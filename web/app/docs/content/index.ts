import authentication from "./authentication";
import backtest from "./backtest";
import baseUrl from "./base-url";
import changelog from "./changelog";
import chartLast5Games from "./chart-last-5-games";
import codeOfConduct from "./code-of-conduct";
import contributing from "./contributing";
import coverage from "./coverage";
import dataModel from "./data-model";
import dataNotice from "./data-notice";
import errors from "./errors";
import introduction from "./introduction";
import matchup from "./matchup";
import missingGames from "./missing-games";
import objects from "./objects";
import playerStats from "./player-stats";
import pregameCutoff from "./pregame-cutoff";
import quickstart from "./quickstart";
import rateLimits from "./rate-limits";
import receiverCard from "./receiver-card";
import runLocally from "./run-locally";
import sampleSizes from "./sample-sizes";
import searchPlayers from "./search-players";
import seasonList from "./season-list";
import seasonPlayers from "./season-players";
import seasonReplay from "./season-replay";
import security from "./security";
import similarMatchups from "./similar-matchups";
import sources from "./sources";
import teamDefense from "./team-defense";
import teammateAbsence from "./teammate-absence";
import weeklySignals from "./weekly-signals";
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
  "/docs/receiver-card": receiverCard,
  "/docs/chart-last-5-games": chartLast5Games,
  "/docs/backtest": backtest,
  "/docs/errors": errors,
  "/docs/rate-limits": rateLimits,
  "/docs/coverage": coverage,
  "/docs/sources": sources,
  "/docs/data-notice": dataNotice,
  "/docs/contributing": contributing,
  "/docs/code-of-conduct": codeOfConduct,
  "/docs/security": security,
  "/docs/api/search-players": searchPlayers,
  "/docs/api/player-stats": playerStats,
  "/docs/api/matchup": matchup,
  "/docs/api/team-defense": teamDefense,
  "/docs/api/similar-matchups": similarMatchups,
  "/docs/api/teammate-absence": teammateAbsence,
  "/docs/api/season-replay": seasonReplay,
  "/docs/api/weekly-signals": weeklySignals,
  "/docs/api/seasons": seasonList,
  "/docs/api/season-players": seasonPlayers,
  "/docs/api/objects": objects,
  "/docs/changelog": changelog,
};
