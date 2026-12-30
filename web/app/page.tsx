import type { Metadata } from "next";
import {
  ApiReference,
  DataCoverage,
  FinalCall,
  Hero,
  NothingPastTheLine,
  Questions,
  SeasonReplay,
} from "./home-sections";
import Quickstart from "./quickstart";
import SiteFooter from "./site-footer";
import SiteNav from "./site-nav";

export const metadata: Metadata = {
  title: "PRESNAP | NFL pregame research API",
  description: "Explore NFL player trends and matchups using only the data available before each kickoff.",
};

export default function Home() {
  return (
    <>
      <SiteNav />
      <main id="main" tabIndex={-1}>
        <Hero />
        <NothingPastTheLine />
        <SeasonReplay />
        <Quickstart />
        <ApiReference />
        <DataCoverage />
        <Questions />
        <FinalCall />
      </main>
      <SiteFooter />
    </>
  );
}
