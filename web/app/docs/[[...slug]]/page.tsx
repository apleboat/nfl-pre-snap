import type { Metadata } from "next";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { ArrowLeft, ArrowRight } from "lucide-react";
import CopyButton from "../../copy-button";
import BlockView, { Endpoint } from "../blocks";
import { content } from "../content";
import styles from "../docs.module.css";
import Hero from "../hero";
import { pageToMarkdown, plainBlocks } from "../markdown";
import { neighbors } from "../nav";
import RichText from "../rich-text";
import Toc from "../toc";
import TryIt from "../try-it";

type Props = PageProps<"/docs/[[...slug]]">;

/** Unknown addresses are a 404 instead of being tried when someone asks. */
export const dynamicParams = false;

export function generateStaticParams() {
  return Object.keys(content).map((href) => ({ slug: href.split("/").slice(2) }));
}

const address = (slug: string[] = []) => ["/docs", ...slug].join("/");

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const page = content[address((await params).slug)];
  return page && { title: page.title === "PRESNAP docs" ? page.title : `${page.title} | PRESNAP docs`, description: page.lead.replaceAll("`", "") };
}

export default async function DocsPage({ params }: Props) {
  // Remove this line to release the docs.
  if (process.env.NODE_ENV !== "development") redirect("/");

  const href = address((await params).slug);
  const page = content[href];
  if (!page) notFound();

  const { title, lead, api, blocks } = page;
  const { previous, next } = neighbors(href);
  const headings = plainBlocks(blocks).flatMap((block) => block.type === "section" ? block.title : block.type === "changes" ? block.date : []);
  const welcome = href === "/docs";

  return (
    <main id="main" tabIndex={-1} className={styles.main} data-kind={welcome ? "welcome" : api ? "api" : undefined}>
      <div className={styles.intro}>
        {welcome ? <Hero title={title} lead={lead} /> : (
          <>
            <div className={styles.title}>
              <h1>{title}</h1>
              <CopyButton text={pageToMarkdown(page)} label="Copy page as Markdown"><span>Copy page</span></CopyButton>
            </div>
            <p className={styles.lead}><RichText text={lead} /></p>
          </>
        )}
        {api && <Endpoint path={api.path} />}
      </div>
      {api ? <TryIt key={href} {...api} /> : !welcome && <Toc key={href} headings={headings} />}
      <article className={styles.article}>
        {blocks.map((block, index) => <BlockView key={index} block={block} />)}
        {(previous || next) && (
          <nav aria-label="Previous and next page" className={styles.pager}>
            {previous && <Link href={previous.href}><small>Previous</small><span><ArrowLeft aria-hidden size={17} />{previous.name}</span></Link>}
            {next && <Link href={next.href} data-next><small>Next</small><span>{next.name}<ArrowRight aria-hidden size={17} /></span></Link>}
          </nav>
        )}
      </article>
    </main>
  );
}
