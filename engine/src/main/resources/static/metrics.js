// First metric drives the chart. First five are the summary, followed by log columns.
export const groups = {
  Passing: [
    'passing_yards',
    'completions',
    'attempts',
    'passing_tds',
    'passing_interceptions',
    'completion_pct',
    'rushing_yards',
    'rushing_tds',
    'sacks_suffered',
    'offense_pct',
  ],
  Rushing: [
    'rushing_yards',
    'carries',
    'rushing_tds',
    'receptions',
    'receiving_yards',
    'targets',
    'receiving_tds',
    'rushing_first_downs',
    'offense_pct',
  ],
  Receiving: [
    'receiving_yards',
    'receptions',
    'targets',
    'receiving_tds',
    'receiving_air_yards',
    'receiving_yards_after_catch',
    'target_share',
    'offense_pct',
  ],
  Defense: [
    'def_tackles_solo',
    'def_tackle_assists',
    'def_sacks',
    'def_interceptions',
    'def_qb_hits',
    'def_tackles_for_loss',
    'def_pass_defended',
    'def_fumbles_forced',
    'defense_pct',
  ],
  Kicking: ['fg_made', 'fg_att', 'fg_long', 'pat_made', 'pat_att', 'fg_missed', 'fg_blocked', 'fg_pct'],
  Punting: ['pt_yards', 'pt_att', 'pt_long', 'pt_net_yards', 'pt_inside_20', 'pt_touchback', 'pt_blocked'],
  Returns: [
    'punt_return_yards',
    'punt_returns',
    'kickoff_return_yards',
    'kickoff_returns',
    'special_teams_tds',
    'st_pct',
  ],
  Snaps: [
    'offense_snaps',
    'defense_snaps',
    'st_snaps',
    'penalties',
    'penalty_yards',
    'offense_pct',
    'defense_pct',
    'st_pct',
  ],
  Other: [
    'fantasy_points',
    'fantasy_points_ppr',
    'penalties',
    'penalty_yards',
    'fumbles_total',
    'fumbles_lost_total',
  ],
};

export function defaultGroup(position) {
  if (position === 'QB') return 'Passing';
  if (['RB', 'FB', 'HB', 'TB'].includes(position)) return 'Rushing';
  if (['WR', 'TE'].includes(position)) return 'Receiving';
  if (['K', 'PK'].includes(position)) return 'Kicking';
  if (position === 'P') return 'Punting';
  if (['KR', 'PR', 'RS'].includes(position)) return 'Returns';
  if (!position || /^(C|G|T|OL|OG|OT|[LR][GT]|LS|OC|OLI|H)$/.test(position)) return 'Snaps';
  return 'Defense';
}

function category(key) {
  if (/^(pass|sack|pacr|attempts|completion)/.test(key)) return 'Passing';
  if (/^(rush|carries)/.test(key)) return 'Rushing';
  if (/^(rece|racr|wopr|air_yards|target)/.test(key)) return 'Receiving';
  if (key.startsWith('def_')) return 'Defense';
  if (/^(fg_|pat_|gwfg_)/.test(key)) return 'Kicking';
  if (key.startsWith('pt_')) return 'Punting';
  if (/^(punt_|kickoff_|special_teams)/.test(key)) return 'Returns';
  if (/^(offense|defense|st)_/.test(key)) return 'Snaps';
  return 'Other';
}

export function columns(group, games) {
  const keys = new Set(groups[group]);
  for (const game of games) {
    for (const key of Object.keys(game.boxScore)) {
      if (category(key) === group) keys.add(key);
    }
  }
  return [...keys];
}

const labels = {
  completions: 'Comp',
  attempts: 'Att',
  sacks_suffered: 'Sacked',
  passing_yards: 'Pass yards',
  passing_tds: 'Pass TD',
  passing_interceptions: 'INT',
  rushing_yards: 'Rush yards',
  rushing_tds: 'Rush TD',
  receiving_yards: 'Rec yards',
  receiving_tds: 'Rec TD',
  receiving_air_yards: 'Air yards',
  receiving_yards_after_catch: 'YAC',
  def_tackles_solo: 'Solo tackles',
  def_tackle_assists: 'Assists',
  def_tackles_for_loss: 'TFL',
  def_interceptions: 'INT',
  def_pass_defended: 'Passes defended',
  def_fumbles_forced: 'Forced fumbles',
  pt_inside_20: 'Inside 20',
  pt_net_yards: 'Net yards',
  fantasy_points_ppr: 'PPR points',
  punt_return_yards: 'Punt return yds',
  kickoff_return_yards: 'Kick return yds',
  special_teams_tds: 'ST touchdowns',
  offense_pct: 'Offense %',
  defense_pct: 'Defense %',
  st_pct: 'ST %',
  completion_pct: 'Completion %',
};

export function label(key) {
  return (
    labels[key] ??
    key
      .replace(/^def_/, '')
      .replace(/^pt_/, 'punt_')
      .replace(/_pct$/, ' %')
      .replace(/60_$/, '60+')
      .replaceAll('_', ' ')
      .replace(/\b(fg|gwfg|pat|qb|epa|st|tds?|cpoe|wopr|racr|pacr|ppr)\b/g, (word) => word.toUpperCase())
      .replace(/^./, (letter) => letter.toUpperCase())
  );
}

const percentage = (key) => /(_pct|_share)$/.test(key);

export function value(game, key) {
  const row = game.boxScore;
  if (key === 'completion_pct') return row.attempts ? row.completions / row.attempts : null;
  if (
    !game.hasStats &&
    !percentage(key) &&
    !/(_snaps|_long|_list|_distance|_cpoe|pacr|racr|wopr)$/.test(key)
  )
    return 0;
  return row[key] ?? null;
}

export function total(games, key) {
  const values = games.map((game) => value(game, key)).filter(Number.isFinite);
  if (!values.length) return null;
  return key.endsWith('_long') ? Math.max(...values) : values.reduce((a, b) => a + b, 0);
}

export function format(number, key) {
  if (number == null || number === '') return '–';
  if (typeof number !== 'number') return String(number);
  const percent = percentage(key);
  return (
    (number * (percent ? 100 : 1)).toLocaleString('en-US', { maximumFractionDigits: percent ? 1 : 2 }) +
    (percent ? '%' : '')
  );
}
