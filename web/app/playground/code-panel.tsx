import { Code, samples } from "../code-tabs";
import CopyButton from "../copy-button";
import styles from "./playground.module.css";

/** Prints JSON with long parts cut to "…", because a full answer can run to thousands of lines. */
export function outline(value: unknown, indent = ""): string {
  const inner = `${indent}  `;
  if (Array.isArray(value)) {
    if (!value.some((item) => typeof item === "object" && item)) return JSON.stringify(value).replaceAll(",", ", ");
    const more = value.length > 1 ? `,\n${inner}… ${value.length - 1} more` : "";
    return `[\n${inner}${outline(value[0], inner)}${more}\n${indent}]`;
  }
  if (typeof value !== "object" || !value) return JSON.stringify(value);
  const lines = Object.entries(value).map(([key, item]) =>
    `${inner}${JSON.stringify(key)}: ${key === "boxScore" && item ? "{ … }" : outline(item, inner)}`);
  return lines.length ? `{\n${lines.join(",\n")}\n${indent}}` : "{}";
}

export default function CodePanel({ path, body, data }: { path: string; body?: string; data?: unknown }) {
  const { curl, js } = samples(path);
  const json = outline(data);

  return (
    <div className={styles.code}>
      {body !== undefined && (
        <section aria-label="JSON">
          <header><h2>JSON</h2><CopyButton key={path} text={body} label="Copy the full JSON" /></header>
          <pre tabIndex={0} role="region" aria-label="JSON response, shortened"><Code text={json} language="json" /></pre>
          {json.includes("…") && <p>Long lists are shortened here. Copy gives you all of it.</p>}
        </section>
      )}
      <section aria-label="curl">
        <header><h2>curl</h2><CopyButton key={path} text={curl} label="Copy curl" /></header>
        <pre><Code text={curl} language="curl" /></pre>
      </section>
      <section aria-label="JavaScript">
        <header><h2>JavaScript</h2><CopyButton key={path} text={js} label="Copy JavaScript" /></header>
        <pre><Code text={js} language="js" /></pre>
      </section>
    </div>
  );
}
