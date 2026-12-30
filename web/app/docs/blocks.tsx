import { Info, TriangleAlert } from "lucide-react";
import styles from "./blocks.module.css";
import CodeBlock from "./code-block";
import type { Block, Cell } from "./content/types";
import Examples from "./examples";
import { figures } from "./figures";
import { objectTable } from "./markdown";
import { headingId } from "./nav";
import Objects from "./objects";
import { requestCode } from "./request-code";
import RichText from "./rich-text";

function Paragraphs({ text }: { text: string }) {
  return text.split("\n\n").map((paragraph) => <p key={paragraph}><RichText text={paragraph} /></p>);
}

function CellText({ cell }: { cell: Cell }) {
  if (typeof cell === "string") return <RichText text={cell} />;
  return (
    <>
      <span className={styles.wide}><RichText text={cell.wide} /></span>
      <span className={styles.phone}><RichText text={cell.phone} /></span>
    </>
  );
}

export function Endpoint({ path }: { path: string }) {
  return <p className={styles.endpoint} translate="no"><strong>GET</strong><span>{path}</span></p>;
}

/** Draws one part of a page. The parts are listed in content/types.ts. */
export default function BlockView({ block }: { block: Block }) {
  switch (block.type) {
    case "section": {
      const Heading = block.small ? "h3" : "h2";
      return (
        <div className={styles.section}>
          <Heading id={headingId(block.title)}>{block.title}</Heading>
          {block.text && <Paragraphs text={block.text} />}
        </div>
      );
    }
    case "text":
      return <div className={styles.section}><Paragraphs text={block.text} /></div>;
    case "list": {
      const List = block.ordered ? "ol" : "ul";
      return <List className={styles.list}>{block.items.map((item) => <li key={item}><RichText text={item} /></li>)}</List>;
    }
    case "request":
      return <CodeBlock code={requestCode(block.path, { base: block.base })} />;
    case "code":
      return <CodeBlock {...block} />;
    case "table":
      return (
        <table className={styles.table} data-plain={block.plain}>
          <colgroup>
            {block.columns.map((column, index) => <col key={column} style={{ width: block.widths[index] && block.widths[index] + 20 }} />)}
          </colgroup>
          <thead><tr>{block.columns.map((column) => <th key={column} scope="col">{column}</th>)}</tr></thead>
          <tbody>
            {block.rows.map((cells, row) => (
              <tr key={row}>
                {cells.map((cell, index) => index
                  ? <td key={index}><CellText cell={cell} /></td>
                  : <th key={index} scope="row"><CellText cell={cell} /></th>)}
              </tr>
            ))}
          </tbody>
        </table>
      );
    case "fields":
      return (
        <dl className={styles.fields}>
          {block.fields.map(({ name, type, rule, text }) => (
            <div key={name}>
              <dt translate="no">{name} <span>{type}</span>{rule && <small data-required={rule === "Required" || undefined}>{rule}</small>}</dt>
              <dd><RichText text={text} /></dd>
            </div>
          ))}
        </dl>
      );
    case "endpoint":
      return <Endpoint path={block.path} />;
    case "objects":
      return (
        <Objects
          items={block.objects.map(({ name, where, text, rows }) => ({
            name,
            where: <RichText text={where} />,
            count: rows.length,
            fields: <>{text && <BlockView block={{ type: "text", text }} />}<BlockView block={objectTable(rows)} /></>,
          }))}
        />
      );
    case "note": {
      const Icon = block.tone ? TriangleAlert : Info;
      return (
        <aside className={styles.note} data-tone={block.tone}>
          <Icon aria-hidden size={19} />
          <div><strong>{block.title}</strong><p><RichText text={block.text} /></p></div>
        </aside>
      );
    }
    case "figure": {
      const Figure = figures[block.name];
      return (
        <figure>
          <Figure />
          <figcaption className="sr-only"><RichText text={block.text} /></figcaption>
        </figure>
      );
    }
    case "examples":
      return <Examples tasks={block.tasks} />;
    case "changes":
      return (
        <section className={styles.changes}>
          <h2 id={headingId(block.date)}>{block.date}</h2>
          <ul>
            {block.items.map(({ tag, title, text }) => (
              <li key={title}>
                <span data-tag={tag}>{tag}</span>
                <div><h3>{title}</h3><p><RichText text={text} /></p></div>
              </li>
            ))}
          </ul>
        </section>
      );
  }
}
