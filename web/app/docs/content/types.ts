import type { Language } from "../request-code";

/**
 * The parts a docs page is made of.
 *
 * In any text, `backticks` mark code, **stars** mark bold and [brackets] link to another page by its name in nav.ts.
 * A blank line ("\n\n") starts a new paragraph.
 */
export type Block =
  /** A heading. It also shows in the "On this page" list, unless it is a small one under another heading. */
  | { type: "section"; title: string; text?: string; small?: boolean }
  | { type: "text"; text: string }
  | { type: "list"; items: string[]; ordered?: boolean }
  /** One request, shown in every language. The path starts after /api/v1. */
  | { type: "request"; path: string; base?: string }
  /** A response with its status, a file or output with a title, or the same code in several languages. */
  | { type: "code"; code: string; title?: string; status?: string }
  | { type: "code"; code: Partial<Record<Language, string>> }
  | {
      type: "table";
      columns: string[];
      /** Pixels for every column except the last. */
      widths: number[];
      rows: Cell[][];
      /** Shows the first column as text instead of code. */
      plain?: boolean;
    }
  | { type: "fields"; fields: { name: string; type: string; rule?: string; text: string }[] }
  /** The address of a second request on an API page. The path starts after /api/v1. */
  | { type: "endpoint"; path: string }
  /** Rows that open and close. Each row is [field, type, what it is], and `where` shows while a row is closed. */
  | { type: "objects"; objects: { name: string; where: string; text?: string; rows: string[][] }[] }
  | { type: "note"; title: string; text: string; tone?: "warning" }
  /** A drawing from figures.tsx. `text` says the same in words, for screen readers, search and Copy page. */
  | { type: "figure"; name: "cutoff" | "missing-games" | "last-5-chart" | "seasons" | "receiver-card" | "backtest"; text: string }
  | { type: "examples"; tasks: Task[] }
  | { type: "changes"; date: string; items: { tag: "New" | "Changed"; title: string; text: string }[] };

/** Phones drop the column titles, so a cell can carry its own wording there. */
export type Cell = string | { wide: string; phone: string };

export type Task = { title: string; about: string; path: string; response: string };

/** A text box, unless it has options (a menu) or is a toggle. */
export type Field = { name: string; value?: string; placeholder?: string; options?: string[]; toggle?: true };

export type Page = {
  title: string;
  lead: string;
  /** For search engines and link previews, when the lead doesn’t describe the page. */
  description?: string;
  blocks: Block[];
  /** For API pages: the path after /api/v1, and the form that sends a real request. */
  api?: { path: string; fields: Field[]; example: string };
};
