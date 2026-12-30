import type { Metadata } from "next";
import BlockView from "../docs/blocks";
import type { Page } from "../docs/content/types";
import styles from "../docs/docs.module.css";
import RichText from "../docs/rich-text";
import Toc from "../docs/toc";
import SiteFooter from "../site-footer";
import SiteNav from "../site-nav";
import dataCredits from "./content/data-credits";
import faq from "./content/faq";
import privacy from "./content/privacy";
import roadmap from "./content/roadmap";
import terms from "./content/terms";

/** Pages of text outside the docs, by address. Unlike the docs, production shows them. */
const pages: Record<string, Page> = { faq, roadmap, terms, privacy, "data-credits": dataCredits };

type Props = PageProps<"/[slug]">;

/** Every other address is a 404. */
export const dynamicParams = false;

export function generateStaticParams() {
  return Object.keys(pages).map((slug) => ({ slug }));
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const page = pages[(await params).slug];
  return page && { title: `${page.title} | PRESNAP`, description: page.lead };
}

export default async function TextPage({ params }: Props) {
  const { title, lead, blocks } = pages[(await params).slug];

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
              <p className={styles.lead}><RichText text={lead} /></p>
            </div>
            <Toc headings={blocks.flatMap((block) => block.type === "section" && !block.small ? block.title : [])} />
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
