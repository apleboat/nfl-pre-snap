import type { ReplayWeek, Yards } from "./api-types";
import type { KeyItem, WeekBar } from "./week-bars";

export const replayKey: KeyItem[] = [["Average before the game", "average"], ["Above"], ["Below", "below"]];

/** What happened each week, next to the average before it. */
export const replayBars = (weeks: ReplayWeek[], kind: Yards = "receiving"): WeekBar[] =>
  weeks.map(({ week, status, player, actual, opponent }) => {
    const value = actual.game?.[`${kind}Yards`] ?? null;
    const prior = kind === "receiving" ? player.totals.yardsPerGame : player.trends?.season[kind].yardsPerGame ?? null;
    // The API still returns an average on a bye. With no game there is nothing to compare.
    const average = value === null ? null : prior;
    return {
      week,
      value,
      average,
      opponent: opponent?.team,
      tone: average === null ? "early" : value! < average ? "below" : undefined,
      missing: status === "BYE" ? "bye"
        : actual.status === "NOT_PLAYED_YET" ? "later"
        : actual.status === "DID_NOT_PLAY" ? "out" : undefined,
    };
  });
