import type { Page } from "./types";

export default {
  title: "Contributing",
  lead: "We welcome bug reports, feature ideas, documentation fixes and code changes, from first-time and experienced contributors alike.",
  blocks: [
    { type: "text", text: "Thanks for your interest in PRESNAP! Please follow our [Code of conduct].\n\nNever post API keys, passwords or private information in issues, pull requests or logs." },
    { type: "section", title: "Report a bug" },
    {
      type: "list", ordered: true,
      items: [
        "Search [existing issues] to see if someone has already reported it.",
        "If not, [open a new issue] and describe what happened, what you expected, and how to reproduce it.",
      ],
    },
    { type: "text", text: "For incorrect, missing or unattributed data, use the Data / Attribution Issue template or email [support@presnap.dev]." },
    { type: "note", tone: "warning", title: "Report security vulnerabilities privately", text: "Email [security@presnap.dev]. Do not open a public issue. See [Security]." },
    { type: "section", title: "Suggest a feature", text: "Open an issue describing the problem and how the feature would help you. For larger changes, please open an issue and wait for feedback before writing a lot of code." },
    { type: "section", title: "Make a change" },
    {
      type: "list", ordered: true,
      items: [
        "Fork [apleboat/nfl-pre-snap] on GitHub.",
        "Clone your fork.",
        "Create a branch for your change.",
        "Follow the [README] and the [pipeline README] for setup and local development.",
        "Make your change and add or update tests where appropriate. Keep PRESNAP’s pregame cutoff rule intact: research before a given week must use only information available before that week. Every research response should include its sample size and any data limitations.",
      ],
    },
    { type: "code", title: "Steps 2 and 3", code: `git clone https://github.com/<your-username>/nfl-pre-snap.git
cd nfl-pre-snap
git switch -c fix/short-description` },
    { type: "section", title: "Run tests", text: "From the repository root, run the Java tests:" },
    { type: "code", title: "Java", code: "(cd engine && ./mvnw test)" },
    { type: "text", text: "Set up the Python pipeline once, and run its tests:" },
    { type: "code", title: "Python", code: `(cd pipeline && uv sync)
(cd pipeline && uv run pytest)` },
    { type: "text", text: "Run the tests for every part of the project your change affects. If you change shared behavior, run both." },
    { type: "section", title: "Open a pull request", text: "Push your branch to your fork:" },
    { type: "code", title: "Terminal", code: `git add .
git commit -m "Describe your change"
git push -u origin fix/short-description` },
    { type: "text", text: "Before running `git add .`, check `git status` and include only the files you intend to submit. Review the diff to make sure it contains no secrets.\n\nOpen a pull request from your branch to the `main` branch of `apleboat/nfl-pre-snap`. Explain what changed and why, link any related issue, list the tests you ran, and update the documentation if behavior changed. Keep each pull request focused on one change. We will review it and may ask for adjustments." },
    { type: "section", title: "Contributor License Agreement / License Grant", text: "You retain copyright in your contributions. By submitting a pull request or any other contribution to PRESNAP, including code, code samples, SDKs and documentation, you grant Rajvir Singh (PRESNAP) a perpetual, worldwide, non-exclusive, royalty-free, irrevocable license to use, copy, modify, distribute, sublicense, and relicense the contribution under any license, including AGPL-3.0, MIT, and separate commercial licenses.\n\nYou confirm that the contribution is your original work or that you have the rights needed to submit it under these terms. If you do not agree to this license grant, please do not submit the contribution." },
    { type: "section", title: "License", text: "PRESNAP server code is licensed under [AGPL-3.0]. Code samples and SDKs are licensed under [MIT]. These code licenses do not cover the underlying data. See [Data credits]." },
  ],
} satisfies Page;
