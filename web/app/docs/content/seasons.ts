import { teams } from "../../teams";

export const firstSeason = 1999;
export const firstSnapSeason = 2013;
/** The season being played. Add one each September. */
export const lastSeason = 2026;

/** Choices for the Try it menus, newest first. */
export const seasons = Array.from({ length: lastSeason - firstSeason + 1 }, (_, index) => String(lastSeason - index));
export const teamCodes = Object.keys(teams);
export const weeks = Array.from({ length: 18 }, (_, index) => String(index + 1));
