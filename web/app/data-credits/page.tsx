import type { Metadata } from "next";
import BlockView from "../docs/blocks";
import dataCredits from "../docs/content/data-credits";
import styles from "../docs/docs.module.css";
import Toc from "../docs/toc";
import SiteFooter from "../site-footer";
import SiteNav from "../site-nav";

const { title, lead, blocks } = dataCredits;

export const metadata: Metadata = { title: `${title} | PRESNAP`, description: lead };

/** Its own page instead of a docs page, so it is public before the docs are. */
export default function DataCreditsPage() {
  return (
    <>
      <a className="skip-link" href="#main">Skip to content</a>
      <SiteNav />
      <div className="page-width">
        <div className={styles.frame}>
          {/* page-width already leaves room at the sides. */}
          <main id="main" tabIndex={-1} className={styles.main} style={{ paddingInline: 0 }}>
            <div className={styles.intro}>
              <div className={styles.title}><h1>{title}</h1></div>
              <p className={styles.lead}>{lead}</p>
            </div>
            <Toc headings={blocks.flatMap((block) => block.type === "section" ? block.title : [])} />
            <article className={styles.article}>
              {blocks.map((block, index) => <BlockView key={index} block={block} />)}
            </article>
          </main>
        </div>
      </div>
      <SiteFooter />
    </>
  );
}
