import LaunchScreen from "./launch-screen";
import PresnapLogo from "./presnap-logo";
import PregamePreview from "./pregame-preview";
import { Sky, Stadium } from "./stadium";
import { pageColors } from "./theme";
import styles from "./launch.module.css";

/** This page has no light design. */
export const viewport = { themeColor: pageColors.dark };

export const metadata = {
  title: "PRESNAP — NFL Pregame Research API | Coming soon",
  description: "Explore NFL player trends and matchups using only the data available before each kickoff.",
};

export default function ComingSoon() {
  return (
    <LaunchScreen>
      <Sky />
      <PresnapLogo />
      <p className="eyebrow">Coming soon</p>
      <h1>NFL pregame<br /><span>research API</span></h1>
      <p className={styles.summary}>
        Explore up-to-date NFL stats or revisit a past matchup.{" "}
        <span>Player trends and matchup analysis use only data available before kickoff.</span>
      </p>
      <div className={styles.field}>
        <Stadium />
        <PregamePreview />
      </div>
    </LaunchScreen>
  );
}
