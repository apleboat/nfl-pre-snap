import { redirect } from "next/navigation";
import {
  ApiReference,
  DataCoverage,
  FinalCall,
  Hero,
  NothingPastTheLine,
  Questions,
  SeasonReplay,
} from "../home-sections";
import Quickstart from "../quickstart";
import SiteFooter from "../site-footer";
import SiteNav from "../site-nav";

export default function Home() {
  if (process.env.NODE_ENV !== "development") redirect("/");

  return (
    <>
      <a className="skip-link" href="#main">Skip to content</a>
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
