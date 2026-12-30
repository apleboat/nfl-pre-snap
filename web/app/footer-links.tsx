"use client";

import Link from "next/link";
import { useId, useState } from "react";
import { ChevronDown } from "lucide-react";
import { githubUrl } from "./requests";
import { pages, research } from "./site-links";
import styles from "./site-footer.module.css";

const columns = [
  {
    title: "Product",
    links: [
      pages.playground,
      { label: "Get a free API key", href: "/get-key" },
      pages.docs,
      pages.reference,
      pages.quickstart,
      pages.roadmap,
    ],
  },
  {
    title: "Research",
    links: research,
  },
  {
    title: "Data",
    links: [
      pages.coverage,
      pages.sources,
      { label: "Code licenses", href: "/docs/sources#code-licenses" },
      pages.faq,
    ],
  },
  {
    title: "Resources",
    links: [
      { label: "GitHub", href: githubUrl },
      pages.changelog,
      { label: "Errors", href: "/docs/errors" },
      pages.limits,
      pages.contributing,
      { label: "Security", href: "/docs/security" },
    ],
  },
];

export function FooterLink({ label, href }: { label: string; href: string }) {
  return href.startsWith("http")
    ? <a href={href} target="_blank" rel="noreferrer">{label}</a>
    : <Link prefetch={false} href={href}>{label}</Link>;
}

/** Columns on wide screens. On phones each title is a button that opens its links, like the rows in the top bar's menu. */
export default function FooterLinks() {
  const id = useId();
  const [open, setOpen] = useState<string>();

  return columns.map(({ title, links }) => (
    <nav key={title} aria-label={`Footer: ${title}`}>
      <h2>{title}</h2>
      <button
        type="button" aria-expanded={open === title} aria-controls={`${id}-${title}`}
        onClick={() => setOpen(open === title ? undefined : title)}
      >
        {title} <ChevronDown aria-hidden size={18} />
      </button>
      {/* The docs keep their footer between pages, so following a link closes the section. */}
      <div id={`${id}-${title}`} data-open={open === title || undefined} onClick={() => setOpen(undefined)}>
        {links.map(({ label, href }) => <FooterLink key={label} label={label} href={href} />)}
      </div>
    </nav>
  ));
}
