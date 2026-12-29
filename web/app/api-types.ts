// Only the response fields the pages read. The engine's Java records are the full source.
// A null number means "no data", which is different from 0.

export type Matchup = {
  season: number;
  week: number;
  status: string; // SCHEDULED, BYE or TEAM_UNKNOWN
  message: string;
  team: { code: string } | null;
  opponent: { team: string; gameId: string; venue: string } | null;
  player: {
    playerName: string;
    sampleSize: number;
    totals: { yardsPerGame: number | null };
    games: { week: number; gameId: string; opponent: string; receivingYards: number | null }[];
  };
  defense: {
    team: string;
    passingYardsAllowed: { perGame: number | null };
    games: { week: number; passingYardsAllowed: number | null }[];
  } | null;
  warnings: string[];
};

export type Signal = {
  metric: string;
  direction: string; // up or down
  recentAverage: number;
  earlierAverage: number;
  change: number;
  recentWeeks: number[];
  earlierWeeks: number[];
  sensitiveWeeks: number[];
};

export type SignalPage = {
  total: number;
  status: string;
  items: {
    playerId: string;
    playerName: string;
    team: string;
    changedTeams: boolean;
    signals: Signal[];
  }[];
};

export type Stats = {
  playerName: string;
  sampleSize: number;
  warnings: string[];
  signals: Signal[];
  actual: {
    status: string;
    message: string;
    week: number;
    comparisons: {
      targets?: {
        value: number | null;
        season: { average: number | null };
        last3: { average: number | null };
      };
    };
  };
};

export type ReplayWeek = {
  week: number;
  status: string;
  player: { totals: { yardsPerGame: number | null } };
  actual: { status: string; game: { receivingYards: number | null } | null };
};
