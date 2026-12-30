"use client";

import { useState } from "react";
import { ChevronRight } from "lucide-react";
import styles from "./blocks.module.css";
import CodeBlock from "./code-block";
import type { Task } from "./content/types";
import { requestCode } from "./request-code";

export default function Examples({ tasks }: { tasks: Task[] }) {
  const [picked, setPicked] = useState(1);
  const { path, response } = tasks[picked];
  return (
    <div className={styles.examples}>
      <div role="group" aria-label="Task">
        {tasks.map(({ title, about }, index) => (
          <button key={title} type="button" aria-pressed={index === picked} onClick={() => setPicked(index)}>
            <span><strong>{title}</strong><small>{about}</small></span>
            {index === picked && <ChevronRight aria-hidden size={17} />}
          </button>
        ))}
      </div>
      <div>
        <CodeBlock flush code={requestCode(path, { named: true, longest: 60 })} />
        <CodeBlock flush status="200 OK" code={response} />
      </div>
    </div>
  );
}
