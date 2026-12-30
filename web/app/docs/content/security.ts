import type { Page } from "./types";

export default {
  title: "Security",
  lead: "How to report a vulnerability privately, and what happens next.",
  blocks: [
    { type: "note", tone: "warning", title: "Do not open a public GitHub issue", text: "Report security vulnerabilities privately by email to [security@presnap.dev]." },
    { type: "section", title: "Supported versions" },
    {
      type: "table", plain: true,
      columns: ["Version", "Supported"],
      widths: [230],
      rows: [
        ["v1.x", "Yes"],
        ["Older versions", "No"],
      ],
    },
    { type: "text", text: "If you self-host PRESNAP, upgrade to the latest v1.x release to receive security fixes." },
    { type: "section", title: "Reporting a vulnerability", text: "Please include as much of the following as you can:" },
    {
      type: "list",
      items: [
        "A description of the vulnerability and its potential impact.",
        "The affected endpoint, component, version or commit.",
        "Steps to reproduce the issue. Include only the details needed to demonstrate it.",
        "Any suggested fix or mitigation.",
        "Whether you would like to be credited, and how you prefer to be named.",
      ],
    },
    { type: "text", text: "Do not include active API keys, passwords or other people’s private information. If an API key may have been exposed, tell us so we can help revoke it." },
    { type: "section", title: "What to expect", text: "We aim to acknowledge your report within 72 hours. We will investigate, keep you informed as we learn more, and work on a fix or mitigation. Please give us a reasonable opportunity to fix the issue before disclosing it publicly.\n\nWhile investigating, do not access, change or delete other users’ data, disrupt the service, or run denial-of-service tests." },
  ],
} satisfies Page;
