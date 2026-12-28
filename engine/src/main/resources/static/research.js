import { groups, defaultGroup, columns, label, value, total, format } from './metrics.js';

const $ = (id) => document.getElementById(id);
const escape = (text) =>
  String(text ?? '–')
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;');
const normalize = (text) =>
  text
    .normalize('NFD')
    .toLowerCase()
    .replace(/[^a-z0-9]/g, '');
let roster = [],
  matches = [],
  selected,
  report,
  limit,
  size = 0;
let directoryRequest, statsRequest;

async function get(url, signal) {
  const response = await fetch(url, { signal });
  if (!response.ok) throw new Error('Request failed (' + response.status + ')');
  return response.json();
}

function options(id, values, placeholder, display = String) {
  const select = $(id);
  select.replaceChildren();
  if (placeholder) select.add(new Option(placeholder, ''));
  for (const item of values) select.add(new Option(display(item), item));
}

function status(message) {
  $('report').hidden = true;
  $('status').textContent = message;
}

// Show a mix of familiar positions first, then the entire directory alphabetically.
const featured = [
  'Patrick Mahomes',
  'Josh Allen',
  'Saquon Barkley',
  'Amon-Ra St. Brown',
  'Travis Kelce',
  'Myles Garrett',
  'Brandon Aubrey',
  'AJ Cole',
  'Justin Jefferson',
  'Lamar Jackson',
];
function rank(player) {
  const index = featured.indexOf(player.playerName);
  return index < 0 ? featured.length : index;
}

async function seasonChanged() {
  directoryRequest?.abort();
  statsRequest?.abort();
  directoryRequest = new AbortController();
  const { signal } = directoryRequest;
  const previous = selected?.playerId;
  selected = report = null;
  roster = [];
  $('q').value = $('count').textContent = '';
  $('results').textContent = 'Loading players…';
  status('Loading season…');
  for (const id of ['q', 'team', 'position']) $(id).disabled = true;
  try {
    roster = await get('/api/seasons/' + $('season').value + '/players', signal);
    roster.sort((a, b) => rank(a) - rank(b) || a.playerName.localeCompare(b.playerName));
    for (const id of ['position', 'team']) {
      const items = new Set(roster.map((p) => p[id]).filter(Boolean));
      options(id, [...items].sort(), id === 'team' ? 'All teams' : 'All positions');
    }
    for (const id of ['q', 'team', 'position']) $(id).disabled = false;
    filter(previous);
  } catch (error) {
    if (signal.aborted) return;
    $('results').textContent = 'Roster unavailable';
    status(error.message + '. Reload to retry.');
  }
}

function filter(preferred = selected?.playerId) {
  const query = normalize($('q').value);
  matches = roster.filter(
    (p) =>
      (!$('position').value || p.position === $('position').value) &&
      (!$('team').value || p.team === $('team').value) &&
      normalize(p.playerName).includes(query),
  );
  $('count').textContent = matches.length.toLocaleString() + ' players';
  limit = 60;
  $('results').scrollTop = 0;
  const player = matches.find((p) => p.playerId === preferred) ?? matches[0];
  if (!player || player !== selected) choose(player);
  renderList();
}

function renderList() {
  const list = $('results');
  list.replaceChildren();
  if (!matches.length) list.textContent = 'No matches. Try changing a filter.';
  const visible = matches.slice(0, limit);
  if (selected && !visible.includes(selected)) visible.unshift(selected);
  for (const player of visible) {
    const button = document.createElement('button');
    button.setAttribute('aria-current', player === selected);
    button.innerHTML =
      '<b>' +
      escape(player.position) +
      '</b><span>' +
      escape(player.playerName) +
      '</span><small>' +
      escape(player.team) +
      '</small>';
    button.onclick = () => {
      list.querySelector('[aria-current=true]')?.removeAttribute('aria-current');
      button.setAttribute('aria-current', 'true');
      choose(player);
    };
    list.append(button);
  }
  if (limit < matches.length) {
    const more = document.createElement('button');
    more.textContent = 'Show more players';
    more.onclick = () => {
      const firstNew = limit;
      limit += 60;
      renderList();
      list.children[firstNew].focus();
    };
    list.append(more);
  }
}

async function choose(player, preserve = false) {
  statsRequest?.abort();
  statsRequest = new AbortController();
  const { signal } = statsRequest;
  selected = player;
  report = null;
  if (!preserve) $('group').selectedIndex = -1;
  if (!player) return status('No players match these filters.');
  status('Loading ' + player.playerName + '…');
  const params = new URLSearchParams({ season: $('season').value });
  if ($('beforeWeek').value) params.set('beforeWeek', $('beforeWeek').value);
  if (replaying()) params.set('includeActual', 'true');
  try {
    report = await get('/api/players/' + encodeURIComponent(player.playerId) + '/stats?' + params, signal);
    if (!report.games.length && !report.actual) {
      return status(
        player.playerName + ' · No appearances in this game window. Try another week or season.',
      );
    }
    const last = report.games.at(-1);
    const position = last?.position || player.position;
    $('identity').textContent = [
      position,
      last?.team || player.team,
      report.season,
      $('beforeWeek').selectedOptions[0].text,
    ]
      .filter(Boolean)
      .join(' · ');
    $('name').textContent = player.playerName;
    if (!preserve || !$('group').value) $('group').value = defaultGroup(position);
    renderSignals();
    $('status').textContent = '';
    $('report').hidden = false;
    changeGroup(preserve ? $('metric').value : null);
  } catch (error) {
    if (!signal.aborted) status(error.message + '. Select a player to retry.');
  }
}

// Signals always compare the last 3 games with earlier ones, whatever window the chart shows.
function renderSignals() {
  $('signalsNote').textContent = report.signals.length
    ? 'Last 3 games in this window compared with earlier games this season.'
    : 'No notable changes to show. Signals cover QB, RB, FB, WR and TE and need at least 6 games.';
  $('signals').replaceChildren(
    ...report.signals.map((signal) => {
      const item = document.createElement('li');
      item.className = signal.direction;
      item.textContent = signal.explanation;
      return item;
    }),
  );
}

const replaying = () => $('replay').getAttribute('aria-pressed') === 'true' && !!$('beforeWeek').value;

function average(games, key) {
  if (key === 'completion_pct') {
    const attempts = total(games, 'attempts');
    return attempts ? total(games, 'completions') / attempts : null;
  }
  const count = games.filter((game) => Number.isFinite(value(game, key))).length;
  return count ? total(games, key) / count : null;
}

// Pre-game numbers come only from report.games. The actual game is never added to that list.
function renderReplay(group) {
  const { actual, games } = report;
  $('replayView').hidden = !actual;
  if (!actual) return;
  $('replayMessage').textContent = actual.message;
  const recent = games.slice(-3);
  const cell = (number, key) => '<td>' + escape(format(number, key)) + '</td>';
  $('replayTable').innerHTML =
    '<table><thead><tr><th></th><th colspan="2">Pre-game · Before Week ' +
    actual.week +
    '</th><th class="current">Actual · Week ' +
    actual.week +
    '</th></tr><tr><th>Per game</th><th>Season</th><th>Last 3</th><th class="current">' +
    (actual.opponent ? (actual.venue === 'AWAY' ? 'at ' : 'vs ') + escape(actual.opponent) : '–') +
    '</th></tr></thead><tbody>' +
    groups[group]
      .map(
        (key) =>
          '<tr><td>' +
          label(key) +
          '</td>' +
          cell(average(games, key), key) +
          cell(average(recent, key), key) +
          '<td class="current">' +
          escape(format(actual.game ? value(actual.game, key) : null, key)) +
          '</td></tr>',
      )
      .join('') +
    '</tbody></table>';
}

function changeGroup(preferred) {
  const keys = columns($('group').value, report.games).filter((k) => !k.endsWith('_list'));
  options('metric', keys, null, label);
  if (keys.includes(preferred)) $('metric').value = preferred;
  else if ($('group').value === 'Snaps' && selected.position === 'LS') $('metric').value = 'st_snaps';
  $('expand').setAttribute('aria-pressed', 'false');
  $('log').scrollLeft = 0;
  draw();
}

function draw() {
  const games = report.games.slice(-size);
  const group = $('group').value;
  const metric = $('metric').value;
  $('summary').innerHTML =
    '<div><small>Games</small><strong>' +
    games.length +
    '</strong></div>' +
    groups[group]
      .slice(0, 5)
      .map(
        (key) =>
          '<div><small>' +
          label(key) +
          '</small><strong>' +
          format(total(games, key), key) +
          '</strong></div>',
      )
      .join('');
  const windowStats = size ? report.trends['last' + size] : report.trends.season;
  const notes = [...windowStats.warnings];
  if (group === 'Receiving') {
    const workload = games.filter((game) => game.offenseSnapShare >= 0.5);
    if (workload.length) {
      const yards = workload.reduce((sum, game) => sum + game.receivingYards, 0);
      notes.unshift(
        (yards / workload.length).toFixed(1) +
          ' receiving yards per game on 50%+ offensive snaps (' +
          workload.length +
          ' games).',
      );
    }
  }
  $('notes').textContent = notes.join(' ');
  renderReplay(group);
  chart(games, metric);
  const expanded = $('expand').getAttribute('aria-pressed') === 'true';
  $('expand').textContent = expanded ? 'Key columns' : 'All columns';
  const keys = [...new Set([metric, ...(expanded ? columns(group, report.games) : groups[group])])];
  $('log').scrollLeft = 0;
  $('log').innerHTML =
    '<table><thead><tr><th>Week · Opp</th>' +
    keys.map((k) => '<th class="' + (k === metric ? 'current' : '') + '">' + label(k) + '</th>').join('') +
    '</tr></thead><tbody>' +
    games
      .map(
        (g) =>
          '<tr><td>' +
          g.week +
          ' · ' +
          escape(g.opponent) +
          '</td>' +
          keys
            .map(
              (k) =>
                '<td class="' +
                (k === metric ? 'current' : '') +
                '">' +
                escape(format(value(g, k), k)) +
                '</td>',
            )
            .join('') +
          '</tr>',
      )
      .join('') +
    '</tbody></table>';
}

function chart(games, metric) {
  const values = games.map((g) => value(g, metric)).filter(Number.isFinite);
  const avg = values.reduce((a, b) => a + b, 0) / values.length;
  $('caption').textContent =
    (values.length
      ? 'Dashed line · Average ' + format(avg, metric) + ' across ' + values.length + ' games'
      : 'No recorded values') + '   ·   – indicates a missed week or unavailable data';
  const low = Math.min(0, ...values),
    high = Math.max(0, ...values);
  const scale = (low < 0 ? 72 : 86) / (high - low || 1);
  const baseline = -low * scale + (low < 0 ? 13 : 0);
  const slots = [];
  let week = (size && games[0]?.week) || 1;
  for (const game of games) {
    while (week < game.week) slots.push({ week: week++ });
    slots.push({ week: game.week, number: value(game, metric) });
    week = game.week + 1;
  }
  const plot = $('chart');
  plot.parentElement.scrollLeft = 0;
  plot.style.minWidth =
    slots.length * Math.max(36, ...values.map((n) => format(n, metric).length * 8 + 6)) + 'px';
  plot.innerHTML =
    slots
      .map(({ week, number }) => {
        const height = Math.abs(number || 0) * scale;
        const bottom = baseline - (number < 0 ? height : 0);
        const bar =
          number == null
            ? ''
            : '<i class="' +
              (number < 0 ? 'negative' : '') +
              '" style="left:50%;bottom:' +
              bottom +
              '%;height:max(2px,' +
              height +
              '%)"></i>';
        const offset = number < 0 ? '- 18px' : '+ 3px';
        return (
          '<div class="slot">' +
          bar +
          '<b style="bottom:calc(' +
          (baseline + (number || 0) * scale) +
          '% ' +
          offset +
          ')">' +
          escape(format(number, metric)) +
          '</b><span>W' +
          week +
          '</span></div>'
        );
      })
      .join('') +
    '<div class="baseline" style="bottom:' +
    baseline +
    '%"></div>' +
    (values.length ? '<div class="average" style="bottom:' + (baseline + avg * scale) + '%"></div>' : '');
}

options(
  'beforeWeek',
  Array.from({ length: 18 }, (_, i) => i + 1),
  'Full season',
  (n) => 'Before Week ' + n,
);
options('group', Object.keys(groups));
$('season').onchange = seasonChanged;
$('replay').onclick = () => {
  $('replay').setAttribute('aria-pressed', !replaying());
  if (selected) choose(selected, true);
};
$('beforeWeek').onchange = () => {
  // A full season has no single game to replay.
  $('replay').disabled = !$('beforeWeek').value;
  if ($('replay').disabled) $('replay').setAttribute('aria-pressed', 'false');
  if (selected) choose(selected, true);
};
for (const id of ['q', 'position', 'team']) $(id).oninput = () => filter();
$('group').onchange = () => changeGroup();
$('metric').onchange = draw;
$('expand').onclick = (event) => {
  const button = event.currentTarget;
  button.setAttribute('aria-pressed', button.getAttribute('aria-pressed') !== 'true');
  draw();
};
for (const button of $('windows').children)
  button.onclick = () => {
    size = Number(button.dataset.size);
    for (const item of $('windows').children) item.setAttribute('aria-pressed', item === button);
    draw();
  };

try {
  const seasons = await get('/api/seasons');
  if (!seasons.length) throw new Error('No seasons loaded yet');
  options('season', seasons);
  // Prefer the most recent past season so a partial import does not open an empty roster.
  $('season').value = seasons.find((year) => year < new Date().getFullYear()) ?? seasons[0];
  await seasonChanged();
} catch (error) {
  $('results').textContent = 'Directory unavailable';
  status(error.message + '. Check the import and reload.');
}
