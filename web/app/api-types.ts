// Only the response fields the pages read. The engine's Java records are the full source.
// A null number means "no data", which is different from 0.

export type Yards = "receiving" | "rushing" | "passing";

export type Game = {
  gameId: string;
  week: number;
  team: string;
  opponent: string;
  receivingYards: number | null;
  rushingYards: number | null;
  passingYards: number | null;
  targets: number | null;
  targetShare: number | null;
  offenseSnapShare: number | null;
  carries: number | null;
  attempts: number | null;
};

type Trend = {
  receiving: { receptions: number; touchdowns: number; yardsPerGame: number | null };
  rushing: { carries: number; touchdowns: number; yardsPerGame: number | null };
  passing: { completions: number; touchdowns: number; yardsPerGame: number | null };
};

export type PlayerLog = {
  playerName: string;
  position: string;
  sampleSize: number;
  totals: { yardsPerGame: number | null };
  games: Game[];
  byeWeeks?: number[]; // Missing from engines before this field.
  trends: { season: Trend; last3: Trend; last5: Trend };
};

export type Matchup = {
  playerName: string;
  season: number;
  week: number;
  status: string; // SCHEDULED, BYE or TEAM_UNKNOWN
  message: string;
  team: { code: string } | null;
  opponent: { team: string; gameId: string; venue: string } | null;
  player: PlayerLog;
  defense: {
    team: string;
    sampleSize: number;
    passingYardsAllowed: { perGame: number | null };
    rushingYardsAllowed: { perGame: number | null };
    games: { week: number; passingYardsAllowed: number | null; rushingYardsAllowed: number | null }[];
    warnings: string[];
  } | null;
  warnings: string[];
};

export type Metric = "targets" | "targetShare" | "offenseSnapShare" | "carries" | "attempts";

export type Signal = {
  metric: Metric;
  direction: string; // up or down
  recentAverage: number;
  earlierAverage: number;
  change: number;
  recentWeeks: number[];
  earlierWeeks: number[];
  recentValues: number[];
  sensitiveWeeks: number[];
};

type Person = { playerId: string; playerName: string; team: string; position: string };

export type SignalPlayer = Person & {
  changedTeams: boolean;
  signals: Signal[];
  teammates: { player: Person; change: Signal }[];
  absences: { player: Person; recentWeeks: number[] }[];
};

export type SignalPage = { total: number; status: string; items: SignalPlayer[] };

export type Stats = PlayerLog & {
  cutoffWeek: number;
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
  opponent: { team: string } | null;
  player: Pick<PlayerLog, "totals"> & Partial<PlayerLog>;
  actual: { status: string; game: (Pick<Game, "receivingYards"> & Partial<Game>) | null };
};

export type SeasonReplay = { season: number; weeks: (ReplayWeek & { playerName: string; team: { code: string } | null; player: PlayerLog })[] };

type Nullable = number | null;
type Values = Record<string, Nullable>;
type Teammate = { playerId: string; playerName: string; position?: string | null };
type Group = { gameCount: number; weeks: number[]; averages: Values };

export type Absence = {
  playerName: string;
  cutoffWeek: number;
  teammateOptions: Teammate[];
  suggestedTeammates: { teammate: Teammate }[];
  teammateAbsence?: {
    teammate: Teammate;
    played: Group;
    didNotPlay: Group;
    unknownWeeks: number[];
    difference: Values;
    warnings: string[];
  };
};

export type Similar = Pick<Matchup, "playerName" | "team" | "week" | "message" | "warnings"> & {
  similarMatchups?: {
    defense: string;
    position: string;
    limits: Record<string, number>;
    playerCount: number;
    gameCount: number;
    games: (Teammate & {
      team: string;
      week: number;
      stats: Record<string, { value: Nullable; prior: { value: Nullable }; difference: Nullable }>;
    })[];
    summary: Record<string, { games: number; gameAverage: Nullable; priorAverage: Nullable }>;
    warnings: string[];
  };
};
