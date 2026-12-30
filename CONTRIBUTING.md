# Contributing to PRESNAP

Thanks for your interest in PRESNAP! We welcome bug reports, feature ideas, documentation fixes and code changes, from first-time and experienced contributors alike. Please follow our [Code of Conduct](CODE_OF_CONDUCT.md).

Never post API keys, passwords or private information in issues, pull requests or logs.

## Report a bug

1. Search [existing issues](https://github.com/apleboat/nfl-pre-snap/issues) to see if someone has already reported it.
2. If not, [open a new issue](https://github.com/apleboat/nfl-pre-snap/issues/new/choose) and describe what happened, what you expected, and how to reproduce it.

For incorrect, missing or unattributed data, use the Data / Attribution Issue template or email support@presnap.dev.

**Report security vulnerabilities privately to security@presnap.dev.** Do not open a public issue. See [SECURITY.md](SECURITY.md).

## Suggest a feature

Open an issue describing the problem and how the feature would help you. For larger changes, please open an issue and wait for feedback before writing a lot of code.

## Make a change

1. Fork [apleboat/nfl-pre-snap](https://github.com/apleboat/nfl-pre-snap) on GitHub.
2. Clone your fork:

   ```sh
   git clone https://github.com/<your-username>/nfl-pre-snap.git
   cd nfl-pre-snap
   ```

3. Create a branch for your change:

   ```sh
   git switch -c fix/short-description
   ```

4. Follow the [README](README.md) and the [pipeline README](pipeline/README.md) for setup and local development.
5. Make your change and add or update tests where appropriate. Keep PRESNAP's pregame cutoff rule intact: research before a given week must use only information available before that week. Every research response should include its sample size and any data limitations.

## Run tests

From the repository root, run the Java tests:

```sh
(cd engine && ./mvnw test)
```

Set up the Python pipeline once, and run its tests:

```sh
(cd pipeline && uv sync)
(cd pipeline && uv run pytest)
```

Run the tests for every part of the project your change affects. If you change shared behavior, run both.

## Open a pull request

Push your branch to your fork:

```sh
git add .
git commit -m "Describe your change"
git push -u origin fix/short-description
```

Before running `git add .`, check `git status` and include only the files you intend to submit. Review the diff to make sure it contains no secrets.

Open a pull request from your branch to the `main` branch of `apleboat/nfl-pre-snap`. Explain what changed and why, link any related issue, list the tests you ran, and update the documentation if behavior changed. Keep each pull request focused on one change. We will review it and may ask for adjustments.

## Contributor License Agreement / License Grant

You retain copyright in your contributions. By submitting a pull request or any other contribution to PRESNAP, including code, code samples, SDKs and documentation, you grant Rajvir Singh (PRESNAP) a perpetual, worldwide, non-exclusive, royalty-free, irrevocable license to use, copy, modify, distribute, sublicense, and relicense the contribution under any license, including AGPL-3.0, MIT, and separate commercial licenses.

You confirm that the contribution is your original work or that you have the rights needed to submit it under these terms. If you do not agree to this license grant, please do not submit the contribution.

## License

PRESNAP server code is licensed under [AGPL-3.0](LICENSE). Code samples and SDKs are licensed under [MIT](LICENSE-MIT). These code licenses do not cover the underlying data. See [DATA_NOTICE.md](DATA_NOTICE.md).
