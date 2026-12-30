import authentication from "./authentication";
import baseUrl from "./base-url";
import changelog from "./changelog";
import chartLast5Games from "./chart-last-5-games";
import coverage from "./coverage";
import dataModel from "./data-model";
import errors from "./errors";
import introduction from "./introduction";
import matchup from "./matchup";
import missingGames from "./missing-games";
import objects from "./objects";
import playerStats from "./player-stats";
import pregameCutoff from "./pregame-cutoff";
import quickstart from "./quickstart";
import rateLimits from "./rate-limits";
import runLocally from "./run-locally";
import sampleSizes from "./sample-sizes";
import searchPlayers from "./search-players";
import sources from "./sources";
import type { Page } from "./types";

/** The words of each page, by the address it has in nav.ts. */
export const content: Record<string, Page> = {
  "/docs": introduction,
  "/docs/quickstart": quickstart,
  "/docs/base-url": baseUrl,
  "/docs/authentication": authentication,
  "/docs/run-locally": runLocally,
  "/docs/pregame-cutoff": pregameCutoff,
  "/docs/sample-sizes": sampleSizes,
  "/docs/missing-games": missingGames,
  "/docs/data-model": dataModel,
  "/docs/chart-last-5-games": chartLast5Games,
  "/docs/errors": errors,
  "/docs/rate-limits": rateLimits,
  "/docs/coverage": coverage,
  "/docs/sources": sources,
  "/docs/api/search-players": searchPlayers,
  "/docs/api/player-stats": playerStats,
  "/docs/api/matchup": matchup,
  "/docs/api/objects": objects,
  "/docs/changelog": changelog,
};
