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
let directoryRequest, statsRequest, splitRequest;

async function get(url, signal) {
  const response = await fetch(url, { signal });
  if (!response.ok) {
    const error = new Error('Request failed (' + response.status + ')');
    error.status = response.status;
    throw error;
  }
  return response.json();
}

function options(id, values, placeholder, display = String) {
  const select = $(id);
  select.replaceChildren();
  if (placeholder) select.add(new Option(placeholder, ''));
  for (const item of values) select.add(new Option(display(item), item));
}

const viewTabs = [...$('views').querySelectorAll('[role=tab]')];
let view = 'stats';
let defenseRequest, seasonRequest;
const weekPrompts = {
  matchup: 'Choose a week to see the scheduled opponent and its earlier defensive results.',
  defense: 'Choose a week to review passing yards, rushing yards and points allowed before kickoff.',
  similarView: 'Choose a week to find players with similar workloads who faced that defense earlier.',
  weekly: 'Choose Week 9 or later to explore workload changes across the league.',
};

function syncPanels() {
  const prompt = !$('beforeWeek').value && weekPrompts[view];
  const league = view === 'weekly' || view === 'defense';
  $('weekPrompt').hidden = !prompt;
  $('report').hidden = !!prompt || league || !report;
  $('status').hidden = !!prompt || league;
  $('groupLabel').hidden = view !== 'stats';
  for (const tab of viewTabs) {
    const id = tab.getAttribute('aria-controls');
    const active = id === view;
    tab.setAttribute('aria-selected', active);
    tab.tabIndex = active ? 0 : -1;
    $(id).hidden = !active || !!prompt;
    if (active && prompt) $('promptTitle').textContent = tab.textContent;
  }
  if (prompt) {
    $('promptMessage').textContent = prompt;
    const first = view === 'weekly' ? 9 : 1;
    options('pickWeek', Array.from({ length: 19 - first }, (_, i) => first + i), 'Choose week', n => 'Before Week ' + n);
  }
}

function selectView(id) {
  view = id;
  syncPanels();
  if (view === 'weekly') loadWeekly(currentPage);
  if (view === 'defense') loadDefense();
  if (view === 'stats') showLatestGames();
}

viewTabs.forEach((tab, index) => {
  tab.onclick = () => selectView(tab.getAttribute('aria-controls'));
  tab.onkeydown = (event) => {
    const n = viewTabs.length;
    const next = { ArrowLeft: (index + n - 1) % n, ArrowRight: (index + 1) % n, Home: 0, End: n - 1 }[event.key];
    if (next === undefined) return;
    event.preventDefault();
    viewTabs[next].focus();
    viewTabs[next].click();
  };
});

function openView(id) {
  selectView(id);
  $('tab-' + id).focus({ preventScroll: true });
  $('views').scrollIntoView({ block: 'start' });
}

function setWeek(week) {
  $('beforeWeek').value = String(week);
  $('beforeWeek').dispatchEvent(new Event('change'));
}
$('pickWeek').onchange = () => setWeek($('pickWeek').value);

function defenseTable(data) {
  const values = (row) => ['passingYardsAllowed', 'rushingYardsAllowed', 'pointsAllowed']
    .map(key => '<td>' + format(row[key]?.perGame ?? (row === data ? null : row[key]), key) + '</td>').join('');
  return '<p>' + escape(data.team) + ' allowed · ' + data.sampleSize + ' games before Week ' + data.beforeWeek +
    '</p><div class="scroll" tabindex="0" aria-label="Defense game log"><table><thead><tr>' +
    '<th>Week · Opp</th><th>Pass yards</th><th>Rush yards</th><th>Points</th></tr></thead><tbody>' +
    '<tr class="mean"><td>Per game</td>' + values(data) + '</tr>' +
    data.games.map(g => '<tr><td>' + g.week + ' · ' + escape(g.opponent) + '</td>' + values(g) + '</tr>').join('') +
    '</tbody></table></div><small>' + escape(data.warnings.join(' ')) + '</small>';
}

function renderOpponent(matchup) {
  $('matchupTitle').textContent = matchup?.message || 'No regular-season schedule loaded for this week.';
  const opponent = matchup?.opponent;
  $('matchupInfo').textContent = opponent
    ? [opponent.gameday, opponent.venue.toLowerCase(), 'Week ' + matchup.week].join(' · ') : '';
  $('opponentLog').innerHTML = matchup?.defense ? defenseTable(matchup.defense) : '';
  $('matchupWarnings').textContent = matchup?.warnings.filter(w => !w.startsWith('Defense:')).join(' ') || '';
}

async function loadDefense() {
  defenseRequest?.abort();
  const week = $('beforeWeek').value;
  const team = $('defenseTeam').value;
  if (view !== 'defense' || !week || !team) return;
  defenseRequest = new AbortController();
  const { signal } = defenseRequest;
  $('defenseLog').textContent = 'Loading defense…';
  try {
    const params = new URLSearchParams({ season: $('season').value, beforeWeek: week });
    const data = await get('/api/v1/teams/' + encodeURIComponent(team) + '/defense?' + params, signal);
    if (!signal.aborted) $('defenseLog').innerHTML = defenseTable(data);
  } catch (error) {
    if (!signal.aborted) $('defenseLog').textContent = 'Defense unavailable for this team and week. Try another selection.';
  }
}
$('defenseTeam').onchange = loadDefense;

function prepareReplay() {
  $('seasonReplay').hidden = true;
  $('seasonReplay').replaceChildren();
  $('replayStart').hidden = !!report.actual;
  $('showReplay').disabled = false;
  $('showReplay').textContent = report.cutoffWeek ? 'Show Week ' + report.cutoffWeek + ' result' : 'Show season results';
  $('replayHint').textContent = report.cutoffWeek
    ? 'Compare the selected game with the earlier season and last three games.'
    : 'Review every regular-season week. Select a week in the results for the full comparison.';
}

$('showReplay').onclick = async () => {
  if (report.cutoffWeek) return $('replay').click();
  seasonRequest?.abort();
  seasonRequest = new AbortController();
  const { signal } = seasonRequest;
  $('showReplay').disabled = true;
  $('replayHint').textContent = 'Loading season results…';
  try {
    const params = new URLSearchParams({ season: report.season, includeActual: true });
    const data = await get('/api/v1/players/' + encodeURIComponent(report.playerId) + '/replay?' + params, signal);
    if (signal.aborted) return;
    const metric = report.position === 'QB' ? 'passingYards' :
      ['RB', 'HB', 'FB'].includes(report.position) ? 'rushingYards' :
      ['WR', 'TE'].includes(report.position) ? 'receivingYards' : 'offenseSnapShare';
    const key = metricKey(metric);
    $('seasonReplay').innerHTML = '<button data-hide>Hide season results</button><h3>Season replay · ' + escape(label(key)) + '</h3>' +
      '<div class="scroll" tabindex="0" aria-label="Season replay"><table><thead><tr><th>Week</th>' +
      '<th>Opponent</th><th>Participation</th><th>Prior avg</th><th>Game</th></tr></thead><tbody>' +
      data.weeks.map(({ week, actual }) => {
        const stat = actual.comparisons[metric];
        return '<tr><td><button data-week="' + week + '">Week ' + week + '</button></td><td>' +
          escape(actual.opponent) + '</td><td>' + escape(actual.status.toLowerCase().replaceAll('_', ' ')) +
          '</td><td>' + format(stat?.season.average, key) + '</td><td>' + format(stat?.value, key) + '</td></tr>';
      }).join('') + '</tbody></table></div>';
    $('replayStart').hidden = true;
    $('seasonReplay').hidden = false;
  } catch (error) {
    if (signal.aborted) return;
    $('replayHint').textContent = 'Season replay unavailable. Try another player or season.';
    $('showReplay').disabled = false;
  }
};
$('seasonReplay').onclick = (event) => {
  if (event.target.closest('[data-hide]')) return prepareReplay();
  const week = event.target.closest('[data-week]')?.dataset.week;
  if (!week) return;
  setReplay(true);
  setWeek(week);
};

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
  seasonRequest?.abort();
  statsRequest?.abort();
  splitRequest?.abort();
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
    roster = await get('/api/v1/seasons/' + $('season').value + '/players', signal);
    roster.sort((a, b) => rank(a) - rank(b) || a.playerName.localeCompare(b.playerName));
    for (const id of ['position', 'team']) {
      const items = new Set(roster.map((p) => p[id]).filter(Boolean));
      options(id, [...items].sort(), id === 'team' ? 'All teams' : 'All positions');
    }
    for (const id of ['q', 'team', 'position']) $(id).disabled = false;
    const previousDefense = $('defenseTeam').value;
    const teams = [...new Set(roster.map(p => p.team).filter(Boolean))].sort();
    options('defenseTeam', teams);
    if (teams.includes(previousDefense)) $('defenseTeam').value = previousDefense;
    loadDefense();
    filter(previous);
    loadWeekly();
  } catch (error) {
    if (signal.aborted) return;
    $('results').textContent = 'Roster unavailable';
    status(error.message + '. Reload to retry.');
  }
}

function playerCount(count) {
  return count.toLocaleString() + (count === 1 ? ' player' : ' players');
}

function filter(preferred = selected?.playerId) {
  const query = normalize($('q').value);
  matches = roster.filter(
    (p) =>
      (!$('position').value || p.position === $('position').value) &&
      (!$('team').value || p.team === $('team').value) &&
      normalize(p.playerName).includes(query),
  );
  $('resetFilters').hidden = !$('q').value && !$('team').value && !$('position').value;
  $('count').textContent = playerCount(matches.length);
  limit = 60;
  $('results').scrollTop = 0;
  const player = matches.find((p) => p.playerId === preferred) ?? matches[0];
  if (!player || player !== selected) choose(player);
  renderList();
}

$('resetFilters').onclick = () => {
  $('q').value = $('team').value = $('position').value = '';
  filter();
  loadWeekly();
  $('q').focus();
};

$('q').onkeydown = (event) => {
  if (event.key === 'Enter' && matches.length && !event.isComposing) $('results').querySelector('button').click();
};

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
      if (view === 'weekly' || view === 'defense') selectView('stats');
      if (matchMedia('(max-width: 760px)').matches) $('directory').open = false;
      if (player !== selected || !report) choose(player);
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
  seasonRequest?.abort();
  statsRequest?.abort();
  splitRequest?.abort();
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
    const base = '/api/v1/players/' + encodeURIComponent(player.playerId);
    const week = $('beforeWeek').value;
    let matchup;
    if (week) {
      params.delete('beforeWeek');
      params.set('week', week);
      try {
        matchup = await get(base + '/matchup?' + params, signal);
      } catch (error) {
        // Stats still supports replay of a week missing from the schedule.
        if (error.status !== 404) throw error;
      }
    }
    const data = matchup ? { ...matchup.player, actual: matchup.actual } : await get(base + '/stats?' + params, signal);
    if (signal.aborted) return;
    report = data;
    const last = report.games.at(-1);
    const position = last?.position || player.position;
    $('identity').textContent = [
      position,
      matchup?.team?.code || last?.team || (!week && player.team),
      report.season,
      $('beforeWeek').selectedOptions[0].text,
    ]
      .filter(Boolean)
      .join(' · ');
    $('name').textContent = player.playerName;
    if (!preserve || !$('group').value) $('group').value = defaultGroup(position);
    renderOpponent(matchup);
    prepareReplay();
    renderSimilar(matchup, week);
    renderTeammates(preserve);
    renderSignals();
    $('status').textContent = '';
    syncPanels();
    changeGroup(preserve ? $('metric').value : null);
  } catch (error) {
    if (!signal.aborted) status(error.message + '. Select a player to retry.');
  }
}

const weeks = (values) => values.join(', ');
const tradeWarning = 'Team changed during this window. Shared comparisons use current-team games only.';

function timing(change) {
  const warning = change.sensitiveWeeks.length
    ? ' Removing any one of these weeks drops the change below the threshold in this direction — ' +
      weeks(change.sensitiveWeeks) + '.'
    : '';
  return ' First observed in Week ' + change.firstObservedWeek + '.' + warning;
}

function describe(change) {
  const values = change.recentValues.map((v) =>
    change.metric.endsWith('Share') ? +(100 * v).toFixed(1) + '%' : v,
  );
  return change.explanation + ' Earlier weeks ' + weeks(change.earlierWeeks) +
    '. Recent values ' + weeks(values) + '.' + timing(change);
}

function period(p) {
  return 'Weeks ' + weeks(p.weeks) + ' (' + weeks(p.targets) + ' targets by game, ' +
    p.completions + ' completions, ' + p.yards + ' yards)';
}

function signalItems(data, onlyPairs = false) {
  const items = [];
  function add(text, direction = 'context') {
    const item = document.createElement('li');
    item.className = direction;
    item.textContent = text;
    items.push(item);
  }
  if (!onlyPairs) {
    if (data.changedTeams) add(tradeWarning);
    const groups = new Map();
    for (const change of data.signals) {
      const key = change.metric === 'targetShare' ? 'targets' : change.metric;
      if (!groups.has(key)) groups.set(key, []);
      groups.get(key).push(change);
    }
    for (const group of groups.values()) {
      const direction = group.every((s) => s.direction === group[0].direction) ? group[0].direction : 'context';
      add(group.map(describe).join(' '), direction);
    }
    for (const t of data.teammates)
      add('During the same weeks, ' + t.player.playerName + ' — ' + describe(t.change));
    for (const a of data.absences)
      add(a.player.playerName + ' played 20+ offensive snaps in Weeks ' + weeks(a.earlierWeeks) +
        ' and didn’t play in Weeks ' + weeks(a.recentWeeks) + '.');
    if (data.missingMetrics.length) add('Insufficient data for ' + data.missingMetrics.map(label).join(', ') + '.');
  }
  for (const c of data.connections) {
    add(c.quarterback.playerName + ' → ' + c.receiver.playerName + ' · ' +
      (c.change > 0 ? '+' : '') + Number(c.change.toFixed(1)) + ' targets per game. ' +
      period(c.earlier) + ' → ' + period(c.recent) + '.' + timing(c) +
      (c.changedTeams ? ' ' + tradeWarning : ''));
  }
  if (data.connectionStatus.includes('unavailable')) add(data.connectionStatus);
  return items;
}

function renderSignals() {
  $('signalsNote').textContent = report.signalStatus;
  $('signals').replaceChildren(...signalItems(report));
}

let weeklyRequest;
let currentPage = 0;
async function loadWeekly(page = 0) {
  weeklyRequest?.abort();
  currentPage = page;
  if (view !== 'weekly') return;
  weeklyRequest = new AbortController();
  const { signal } = weeklyRequest;
  const week = $('beforeWeek').value;
  $('weeklyList').replaceChildren();
  $('previousPage').disabled = $('nextPage').disabled = true;
  if (!week) {
    $('weekStatus').textContent = 'Choose Before Week 9 or later in Game window.';
    return;
  }
  const only = $('pairsOnly').getAttribute('aria-pressed') === 'true';
  const params = new URLSearchParams({
    season: $('season').value, week, team: $('team').value, position: $('position').value,
    connectionsOnly: only, page, size: 10, includeActual: replaying(),
  });
  $('weekStatus').textContent = 'Checking Week ' + week + '…';
  try {
    const data = await get('/api/v1/signals?' + params, signal);
    if (signal.aborted) return;
    currentPage = page;
    $('weekStatus').textContent = data.total
      ? playerCount(data.total) + ' · Page ' + (page + 1) + ' of ' + Math.ceil(data.total / data.size) + (data.status.includes('unavailable') ? ' · Connection data unavailable.' : '')
      : data.status;
    for (const entry of data.items) {
      const block = document.createElement('details');
      const heading = document.createElement('summary');
      heading.textContent = [entry.playerName, entry.team, entry.position,
        entry.strength.toFixed(2) + '× minimum'].filter(Boolean).join(' · ');
      const list = document.createElement('ul');
      list.append(...signalItems(entry, only));
      if (entry.actual) {
        const result = document.createElement('li');
        result.textContent = 'Week ' + week + ' · ' + entry.actual.message;
        list.append(result, ...followUps(entry.actual, only));
      }
      block.append(heading, list);
      const player = roster.find(p => p.playerId === entry.playerId);
      if (player) {
        const open = document.createElement('button');
        open.textContent = 'Research ' + entry.playerName;
        open.onclick = () => {
          $('q').value = '';
          // Weekly filters use the team at the cutoff. The directory can show a later team after a trade.
          if ($('team').value && $('team').value !== player.team) $('team').value = '';
          if ($('position').value && $('position').value !== player.position) $('position').value = '';
          filter(player.playerId);
          openView('signalsView');
        };
        block.append(open);
      }
      $('weeklyList').append(block);
    }
    $('previousPage').disabled = page === 0;
    $('nextPage').disabled = (page + 1) * data.size >= data.total;
  } catch (error) {
    if (!signal.aborted) $('weekStatus').textContent = error.message;
  }
}

$('pairsOnly').onclick = (event) => {
  const button = event.currentTarget;
  button.setAttribute('aria-pressed', button.getAttribute('aria-pressed') !== 'true');
  loadWeekly();
};
$('previousPage').onclick = () => loadWeekly(currentPage - 1);
$('nextPage').onclick = () => loadWeekly(currentPage + 1);
for (const id of ['team', 'position', 'beforeWeek'])
  $(id).addEventListener('change', () => loadWeekly());

const replaying = () => $('replay').getAttribute('aria-pressed') === 'true' && !!$('beforeWeek').value;

const metricKey = (name) => name.replace(/[A-Z]/g, (letter) => '_' + letter.toLowerCase());
const continued = (answer) => answer == null ? 'Unknown' : answer ? 'Continued' : 'Did not continue';

function renderTeammates(preserve) {
  const select = $('without');
  const previous = preserve ? select.value : '';
  const peers = report.teammateOptions;
  options('without', [], peers.length ? 'Select teammate' : 'No shared games');
  for (const peer of peers) select.add(new Option(peer.playerName, peer.playerId));
  select.disabled = !peers.length;
  if (peers.some((p) => p.playerId === previous)) select.value = previous;
  const suggestions = $('peerSuggestions');
  suggestions.replaceChildren();
  if (!report.suggestedTeammates.length) {
    suggestions.textContent = peers.length
      ? 'No regular teammates with confirmed absences and comparable workloads. Missing snap reports stay unknown.'
      : 'No earlier appearances with a confirmed teammate in this window.';
  } else {
    suggestions.append('Suggested ');
    for (const s of report.suggestedTeammates) {
      const button = document.createElement('button');
      button.textContent = s.teammate.playerName + ' · ' + label(metricKey(s.metric)) +
        ' · ' + s.missedWeeks.length + ' missed';
      button.onclick = () => {
        select.value = s.teammate.playerId;
        loadSplit();
      };
      suggestions.append(button);
    }
  }
  loadSplit();
}

$('without').onchange = loadSplit;

async function loadSplit() {
  splitRequest?.abort();
  const without = $('without').value;
  $('splitResult').hidden = !without;
  if (!without) return;
  splitRequest = new AbortController();
  const { signal } = splitRequest;
  $('splitTable').replaceChildren();
  $('splitWarnings').textContent = $('splitActual').textContent = '';
  $('splitWeeks').textContent = 'Checking shared games…';
  const params = new URLSearchParams({ season: report.season, without });
  const base = '/api/v1/players/' + encodeURIComponent(report.playerId);
  if (report.cutoffWeek) params.set('week', report.cutoffWeek);
  if (replaying()) params.set('includeActual', 'true');
  try {
    const path = report.cutoffWeek ? '/teammate-absence?' : '/stats?';
    const data = await get(base + path + params, signal);
    if (signal.aborted) return;
    const { teammate, played, didNotPlay, unknownWeeks, difference, warnings } = data.teammateAbsence;
    const describeWeeks = (group) => group.length ? weeks(group) : 'none';
    $('splitWeeks').textContent = 'Weeks played · ' + describeWeeks(played.weeks) +
      '  /  Didn’t play · ' + describeWeeks(didNotPlay.weeks) + '  /  Unknown · ' + describeWeeks(unknownWeeks);
    const cell = (group, name) => '<td>' + format(group.averages[name], metricKey(name)) +
      (group.counts[name] < group.gameCount ? ' (' + group.counts[name] + ')' : '') + '</td>';
    $('splitTable').innerHTML = '<table><thead><tr><th>Per game</th><th>Played (' + played.gameCount +
      ')</th><th>Didn’t play (' + didNotPlay.gameCount + ')</th><th>Difference</th>' +
      (data.actual ? '<th>Week ' + data.actual.week + '</th>' : '') + '</tr></thead><tbody>' +
      Object.entries(difference).map(([name, delta]) => {
        const key = metricKey(name);
        const gap = delta == null ? '–' : (delta > 0 ? '+' : '') +
          (name.endsWith('Share') ? +(delta * 100).toFixed(2) + ' pp' : format(delta, key));
        const actual = data.actual ? '<td>' + format(data.actual.comparisons[name]?.value, key) + '</td>' : '';
        return '<tr><td>' + escape(label(key)) + '</td>' + cell(played, name) + cell(didNotPlay, name) +
          '<td>' + gap + '</td>' + actual + '</tr>';
      }).join('') + '</tbody></table>';
    $('splitWarnings').textContent = 'Difference = without minus with. Shares use percentage points. ' +
      'Counts beside averages show available games. ' + warnings.join(' ');
    if (data.actual) {
      const state = data.actual.teammateAbsence.status;
      const description = state === 'PLAYED' ? 'played' :
        state === 'DID_NOT_PLAY' ? 'didn’t play' : 'participation unknown';
      $('splitActual').textContent = 'Week ' + data.actual.week + ' · ' + teammate.playerName + ' · ' + description;
    }
  } catch (error) {
    if (!signal.aborted) $('splitWeeks').textContent = error.message + '. Select another teammate to retry.';
  }
}

function renderSimilar(matchup, week) {
  $('similar').hidden = !week;
  if (!week) return;
  const data = matchup?.similarMatchups;
  $('similarTitle').textContent = data ? 'Similar matchups against ' + data.defense : 'Similar matchups';
  $('similarChoice').hidden = !data?.gameCount;
  $('similarMethod').hidden = !data || !Object.keys(data.limits).length;
  $('similarWarnings').textContent = data?.warnings.join(' ') || '';
  $('similarTable').replaceChildren();
  if (!data) {
    $('similarCount').textContent = matchup?.message || 'No regular-season schedule loaded for Week ' + week + '.';
    return;
  }
  const { position, playerCount, gameCount, limits, selectedRole, games, summary } = data;
  const metrics = Object.keys(limits);
  const title = (m) => label(metricKey(m));
  const number = (n, m) => format(n, metricKey(m));
  const gap = (n, m) => n == null ? '–' : (n > 0 ? '+' : '') +
    (m.endsWith('Share') ? +(100 * n).toFixed(2) + ' pp' : number(n, m));
  const name = (g) => escape(g.playerName) + ' · ' + escape(g.team);
  $('similarCount').textContent = playerCount + ' comparable players · ' + gameCount +
    ' earlier games · ' + (position || 'Unknown position') + ' · Before Week ' + week;
  $('similarRule').textContent = 'Each player needs three earlier values per metric. We compare same-position ' +
    'averages before each game, keeping up to eight games closest on their largest relative gap. Limits are ' +
    metrics.map((m) => title(m) + ' ' + gap(limits[m], m).replace('+', '±')).join(', ') +
    '. Parentheses show games with data. A dash means unavailable.';
  const roleRow = (who, role) => '<tr><td>' + who + '</td>' + metrics.map((m) =>
    '<td>' + number(role.metrics[m].value, m) + ' (' + role.metrics[m].count + ')</td>').join('') + '</tr>';
  $('roleTable').innerHTML = '<table><thead><tr><th>Pre-game role</th>' +
    metrics.map((m) => '<th>' + title(m) + '</th>').join('') + '</tr></thead><tbody>' +
    roleRow(escape(matchup.playerName), selectedRole) +
    games.map((g) => roleRow(name(g) + ' · W' + g.week, g.role)).join('') + '</tbody></table>';
  if (!gameCount) return;
  const select = $('similarMetric');
  const previous = select.value;
  options('similarMetric', Object.keys(summary), null, title);
  select.value = Object.hasOwn(summary, previous) ? previous :
    position === 'QB' ? 'passingYards' : ['RB', 'FB'].includes(position) ? 'rushingYards' : 'receivingYards';
  function drawComparison() {
    const metric = select.value;
    const combined = summary[metric];
    const cells = (prior, game, difference) => '<td>' + number(prior, metric) + '</td><td class="current">' +
      number(game, metric) + '</td><td>' + gap(difference, metric) + '</td>';
    $('similarTable').innerHTML = '<table><thead><tr><th>Player · Team</th><th>Week</th>' +
      '<th>Own prior avg</th><th>vs ' + escape(data.defense) + '</th><th>Difference</th></tr></thead><tbody>' +
      games.map((g) => {
        const stat = g.stats[metric];
        return '<tr><td>' + name(g) + '</td><td>' + g.week + '</td>' +
          cells(stat.prior.value, stat.value, stat.difference) + '</tr>';
      }).join('') + '</tbody><tfoot><tr><td>Mean · ' + combined.games + ' paired games</td><td></td>' +
      cells(combined.priorAverage, combined.gameAverage, combined.difference) + '</tr></tfoot></table>';
  }
  select.onchange = drawComparison;
  drawComparison();
}

function followUps(actual, onlyPairs = false) {
  const rows = [];
  function add(text) {
    const item = document.createElement('li');
    item.textContent = text;
    rows.push(item);
  }
  function change(c) {
    const key = metricKey(c.metric);
    return label(key) + ' ' + format(c.value, key) + ' · ' + continued(c.continued) +
      ' (' + c.direction + ' from ' + format(c.earlierAverage, key) + ')';
  }
  if (!onlyPairs) {
    for (const c of actual.signalResults) add(change(c));
    for (const t of actual.teammateResults) {
      const status = t.status.toLowerCase().replaceAll('_', ' ');
      add(t.player.playerName + ' · ' + status + (t.change ? ' · ' + change(t.change) :
        t.offenseSnaps != null ? ' · ' + t.offenseSnaps + ' offensive snaps' : ''));
    }
  }
  for (const pair of actual.connectionResults) {
    add(pair.quarterback.playerName + ' → ' + pair.receiver.playerName + ' · ' +
      (pair.targets == null ? pair.message : pair.targets + ' targets, ' + pair.completions +
        ' completions, ' + pair.yards + ' yards · ' + continued(pair.continued)));
  }
  return rows;
}

function comparisonRows(comparisons) {
  return Object.entries(comparisons).map(([name, stat]) => {
    const key = metricKey(name);
    function baseline(b) {
      const delta = Math.abs(b.difference);
      const amount = /(share|pct)$/.test(key) ? +(delta * 100).toFixed(2) + ' pp' : format(delta, key);
      const text = b.difference ? amount + ' ' + b.description : b.description;
      return '<td>' + format(b.average, key) + '<small>' + escape(text) + '</small></td>';
    }
    return '<tr><td>' + escape(label(key)) + '</td>' + baseline(stat.season) + baseline(stat.last3) +
      '<td class="current">' + format(stat.value, key) + '</td></tr>';
  }).join('');
}

function renderReplay() {
  const { actual } = report;
  $('replayView').hidden = !actual;
  if (!actual) return;
  $('replayTitle').textContent = 'Week ' + actual.week + ' replay';
  $('replayMessage').textContent = actual.message;
  $('followUps').replaceChildren(...followUps(actual));
  const defense = actual.opponent
    ? '<tr><th colspan="4">' + escape(actual.opponent) + ' defense · Allowed</th></tr>' +
      comparisonRows(actual.defense) : '';
  $('replayTable').innerHTML =
    '<table><thead><tr><th>Per game</th><th>Pre-game season</th><th>Pre-game last 3</th>' +
    '<th class="current">Week ' + actual.week + '</th></tr></thead><tbody>' +
    comparisonRows(actual.comparisons) + defense + '</tbody></table>' +
    '<small>Differences compare the actual game with each pre-game average. Shares use percentage points (pp). ' +
    'A change continued if the game stayed on the same side of the earlier signal average.</small>';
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
  $('summary').innerHTML = '<div><small>Games</small><strong>' + games.length + '</strong></div>' +
    groups[group].slice(0, 5).map(key =>
      '<button data-key="' + key + '" aria-pressed="' + (key === metric) + '">' +
      '<small>' + label(key) + '</small><strong>' + format(total(games, key), key) + '</strong></button>'
    ).join('');
  $('chartHint').hidden = !games.length;
  $('chart').hidden = !games.length;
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
  renderReplay();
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
          '<tr><td><button data-game="' + g.week + '">' +
          'W' + g.week +
          ' · ' +
          escape(g.opponent) +
          '</button></td>' +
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

$('summary').onclick = event => {
  const key = event.target.closest('[data-key]')?.dataset.key;
  if (!key) return;
  $('metric').value = key;
  draw();
  $('summary').querySelector('[aria-pressed=true]').focus({ preventScroll: true });
};

$('stats').addEventListener('click', event => {
  const week = Number(event.target.closest('[data-game]')?.dataset.game);
  if (!week) return;
  const game = report.games.find(g => g.week === week);
  const dialog = $('game');
  dialog.dataset.week = week;
  dialog.returnValue = '';
  $('gameTitle').textContent = 'Week ' + week + ' · ' + game.team + ' vs ' + game.opponent;
  $('gamePlayer').textContent = selected.playerName + ' · ' + report.season;
  const keys = new Set([$('metric').value, ...groups[$('group').value]]);
  $('gameStats').innerHTML = [...keys].map(key =>
    '<dt>' + escape(label(key)) + '</dt><dd>' + escape(format(value(game, key), key)) + '</dd>'
  ).join('');
  dialog.showModal();
});

$('game').onclose = () => {
  const id = $('game').returnValue;
  if (!id) return;
  setReplay(id === 'replayPanel');
  setWeek($('game').dataset.week);
  openView(id);
};

function chart(games, metric) {
  const values = games.map((g) => value(g, metric)).filter(Number.isFinite);
  const avg = values.reduce((a, b) => a + b, 0) / values.length;
  $('caption').textContent = !games.length
    ? 'No games played in this window. Try a later week or another season.'
    : values.length
      ? 'Dashed line shows the average of ' + format(avg, metric) + ' across ' + values.length +
        (values.length === 1 ? ' game.' : ' games.') + ' A dash means no recorded value.'
      : 'No values recorded for this stat. Choose another metric.';
  const low = Math.min(0, ...values),
    high = Math.max(0, ...values);
  const scale = (low < 0 ? 72 : 86) / (high - low || 1);
  const baseline = -low * scale + (low < 0 ? 13 : 0);
  const slots = [];
  let week = (size && games[0]?.week) || 1;
  for (const game of games) {
    while (week < game.week) slots.push({ week: week++ });
    slots.push({ week: game.week, game, number: value(game, metric) });
    week = game.week + 1;
  }
  const plot = $('chart');
  plot.style.minWidth =
    slots.length * Math.max(36, ...values.map((n) => format(n, metric).length * 8 + 6)) + 'px';
  plot.innerHTML =
    slots
      .map(({ week, game, number }) => {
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
          (game ? '<button class="slot" data-game="' + week + '"><span class="opponent">' +
            escape(game.opponent) + '</span>' : '<div class="slot">') +
          bar +
          '<b style="bottom:calc(' +
          (baseline + (number || 0) * scale) +
          '% ' +
          offset +
          ')">' +
          escape(format(number, metric)) +
          '</b><span>W' +
          week +
          '</span>' + (game ? '</button>' : '</div>')
        );
      })
      .join('') +
    '<div class="baseline" style="bottom:' +
    baseline +
    '%"></div>' +
    (values.length ? '<div class="average" style="bottom:' + (baseline + avg * scale) + '%"></div>' : '');
  showLatestGames();
}

function showLatestGames() {
  const viewport = $('chart').parentElement;
  viewport.scrollLeft = viewport.scrollWidth;
}

options(
  'beforeWeek',
  Array.from({ length: 18 }, (_, i) => i + 1),
  'Full season',
  (n) => 'Before Week ' + n,
);
options('group', Object.keys(groups));
if (matchMedia('(max-width: 760px)').matches) $('directory').open = false;
$('season').onchange = seasonChanged;
function stepWeek(offset) {
  setWeek(Number($('beforeWeek').value) + offset);
}
$('previousWeek').onclick = () => stepWeek(-1);
$('nextWeek').onclick = () => stepWeek(1);
function setReplay(enabled) {
  $('replay').setAttribute('aria-pressed', enabled);
  $('replay').textContent = enabled ? 'Hide actual result' : 'Show actual result';
}
$('replay').onclick = () => {
  setReplay(!replaying());
  if (replaying() && !['weekly', 'absence', 'replayPanel'].includes(view)) selectView('replayPanel');
  loadWeekly(currentPage);
  if (selected) choose(selected, true);
};
$('beforeWeek').onchange = () => {
  syncPanels();
  loadDefense();
  const week = Number($('beforeWeek').value);
  $('previousWeek').disabled = week <= 1;
  $('nextWeek').disabled = week >= 18;
  // A full season has no single game to replay.
  $('replay').hidden = !week;
  if (!week) setReplay(false);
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
  const seasons = await get('/api/v1/seasons');
  if (!seasons.length) throw new Error('No seasons loaded yet');
  options('season', seasons);
  // Prefer the most recent past season so a partial import does not open an empty roster.
  $('season').value = seasons.find((year) => year < new Date().getFullYear()) ?? seasons[0];
  await seasonChanged();
} catch (error) {
  $('results').textContent = 'Directory unavailable';
  status(error.message + '. Check the import and reload.');
}
