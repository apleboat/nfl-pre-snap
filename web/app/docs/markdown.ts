import type { Block, Cell, Page } from "./content/types";
import { linkTo } from "./nav";
import { languages, requestCode } from "./request-code";

const site = "https://presnap.dev";

/** Turns [Page name] into a Markdown link, or into plain text when that page isn't written yet. */
const links = (text: string) => text.replace(/(`[^`]+`)|\[([^\]]+)\]/g, (match, code, name) => {
  if (code) return match;
  const href = linkTo(name);
  return href ? `[${name}](${href.startsWith("/") ? site + href : href})` : name;
});

const fence = (code: string, language = "") => `\`\`\`${language}\n${code}\n\`\`\``;
const cell = (value: Cell) => links(typeof value === "string" ? value : value.wide).replaceAll("|", "\\|");
const row = (cells: string[]) => `| ${cells.join(" | ")} |`;

function allLanguages(code: Partial<Record<(typeof languages)[number], string>>) {
  return languages.flatMap((language) => {
    const text = code[language];
    return text ? [fence(text, language === "curl" ? "bash" : language.toLowerCase())] : [];
  }).join("\n\n");
}

export function blockToMarkdown(block: Block): string {
  switch (block.type) {
    case "section": return `## ${block.title}${block.text ? `\n\n${links(block.text)}` : ""}`;
    case "text": return links(block.text);
    case "request": return allLanguages(requestCode(block.path, { base: block.base }));
    case "code":
      if (typeof block.code !== "string") return allLanguages(block.code);
      return `${"title" in block && block.title ? `${block.title}:\n\n` : ""}${"status" in block && block.status ? `${block.status}:\n\n` : ""}${fence(block.code)}`;
    case "table":
      return [row(block.columns), row(block.columns.map(() => "---")), ...block.rows.map((cells) => row(cells.map(cell)))].join("\n");
    case "fields":
      return block.fields.map(({ name, type, rule, text }) => `- \`${name}\` (${type}${rule ? `, ${rule}` : ""}): ${links(text)}`).join("\n");
    case "note": return `> **${block.title}**\n> ${links(block.text)}`;
    case "figure": return links(block.text);
    case "examples":
      return block.tasks.map(({ title, about, path, response }) =>
        `### ${title}\n\n${about}.\n\n${allLanguages(requestCode(path))}\n\n${fence(response)}`).join("\n\n");
    case "changes":
      return `## ${block.date}\n\n${block.items.map(({ tag, title, text }) => `- **${tag}: ${title}.** ${links(text)}`).join("\n")}`;
  }
}

/** The whole page, for the Copy page button. */
export function pageToMarkdown({ title, lead, api, blocks }: Page) {
  return [`# ${title}`, lead, ...(api ? [`\`GET ${api.path}\``] : []), ...blocks.map(blockToMarkdown)].join("\n\n") + "\n";
}
