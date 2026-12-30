import Link from "next/link";
import { linkTo } from "./nav";

/** Text with `code` in backticks and [Page name] links. */
export default function RichText({ text }: { text: string }) {
  return text.split(/(`[^`]+`|\[[^\]]+\])/).map((part, index) => {
    if (index % 2 === 0) return part;
    const inside = part.slice(1, -1);
    if (part[0] === "`") return <code key={index} translate="no">{inside}</code>;
    const href = linkTo(inside);
    return href.startsWith("/")
      ? <Link key={index} href={href}>{inside}</Link>
      : <a key={index} href={href} target={href.startsWith("mailto:") ? undefined : "_blank"} rel="noreferrer">{inside}</a>;
  });
}
