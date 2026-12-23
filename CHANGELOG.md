# Changelog

All notable changes to Acta Diurna are documented here. The format follows [Keep a Changelog](https://keepachangelog.com/en/1.1.0/), and the project adheres to [Semantic Versioning](https://semver.org/spec/v2.0.0.html).

## [Unreleased]

## [0.19.0] - 2026-12-23

### Added

- **Installation without a build.** `docker compose up -d` downloads the published image, for Intel, AMD and ARM machines. Add `--build` to run your own changes. (Romain G.)

## [0.18.0] - 2026-12-23

### Changed

- **Charts keep a readable size on wide screens.** A chart used to grow with the page until it was taller than the screen, with oversized labels. It now stops growing and stays centred. (Romain G.)
- **The image runs on Node 24.** Node 22 stops receiving security fixes in April 2027. Nothing to do if you use Docker; running from source now needs Node 24. (Romain G.)
- **Updated dependencies**, among them the mail library, which refuses a malformed address instead of guessing the intended one. PostgreSQL and Caddy move to their latest minor versions. (Romain G.)

### Fixed

- **KPI arrows no longer pass judgement.** A figure going down was always red, even when fewer is better, such as open items or delays. Both arrows now have the same neutral colour. (Romain G.)

## [0.17.0] - 2026-12-23

The first published version. The history of its development, story by story, is in [docs/qa/changelog-development.md](docs/qa/changelog-development.md).

### Added

#### Reading

- **Slides and scroll in one page.** A report opens as fullscreen slides that scroll when they need to, with keyboard and touch navigation, a table of contents and links to a section. (Romain G.)
- **Three reading levels.** The reader chooses summary, full or technical, and each section or block can be limited to some of them. (Romain G.)
- **Detail pages.** A phrase, a table row or a matrix finding can open a page kept out of the main flow, with a way back to where the reader was. (Romain G.)
- **Presenter view.** A page for the author shows the current section, the speaker notes, the next section and a timer. Notes never reach readers. (Romain G.)
- **Four themes and a reader width**, chosen per report. Fonts are served by the instance. (Romain G.)

#### Writing

- **A visual editor.** Sections and blocks are edited in place, moved by dragging or from the keyboard, and previewed as readers will see them. Changes are saved as you type, with undo and redo. (Romain G.)
- **Fifteen kinds of block**: text, tables, charts, KPIs, images, comparison matrices, set memberships, legends, chips, field grids, callouts, card grids, lists, timelines and code. (Romain G.)
- **Scales shared by a whole report.** A severity, a status or a source gets its label and colour once, and matrices, legends, badges and table cells use them. (Romain G.)
- **Paste findings into a comparison matrix**, from a spreadsheet or a CSV. Any problem is listed with its row, and nothing is added until the grid is clean. (Romain G.)
- **Skeletons.** Compose a structure from ready-made sections, or save any report as a skeleton: it keeps the wording and the column mappings and drops the figures. (Romain G.)

#### Data and recurring reports

- **Tables, charts and KPIs filled from CSV or JSON.** The next file refills every block in one action. A field that was renamed or is missing is reported with the closest match, and each block says which date its data is from. (Romain G.)
- **The next issue starts from the previous one.** Duplicating a report links the two, and the new issue can say what changed. (Romain G.)
- **Changes on figures.** A KPI shows how it moved since the previous issue, and so does each number of a table column when you tick "Changes". Rows are matched by a column that names them, so sorting does not matter. (Romain G.)
- **What changed since the last issue.** The author sees the sections and blocks added, removed, moved or edited. A summary for readers can be switched on in the editor. (Romain G.)

#### Sharing

- **Share links** with an optional expiry, revoked in one click, which also ends open sessions. A link can be copied again at any time from the share page. (Romain G.)
- **Readers verified by email, without an account.** A link can be restricted to named recipients, and the instance to chosen email domains. (Romain G.)
- **Access history.** Each author sees who opened their reports and when, with a retention period the operator chooses. (Romain G.)

#### Automation and AI

- **REST API.** Reports, skeletons, data and images, with personal access tokens and the same validation as the workspace. The instance publishes its OpenAPI description and the schema of a report. (Romain G.)
- **MCP server.** An agent can read the schema, write a report, push data, start the next issue and publish. (Romain G.)
- **Drafting from an outline.** The model proposes an outline, you edit and approve it, and only then does it write the draft. It works with any OpenAI-compatible endpoint, and nothing is called until you configure and enable one. (Romain G.)

#### Operating an instance

- **Two modes, chosen by the email settings.** Without email, one author signs in with a password. With it, several authors sign in by email link and each sees only their own reports. (Romain G.)
- **Docker Compose deployment**: the app, PostgreSQL, and an optional Caddy proxy with automatic HTTPS. Settings are checked at start, and database migrations run on their own. (Romain G.)
- **Automatic cleaning** of expired sign-in links, unused data sets and images, on a schedule the operator sets. (Romain G.)
- **Documentation by subject** under `docs/`, with an [illustrated tour](docs/tour.md). (Romain G.)

### Changed

For an instance that already runs from the `main` branch:

- **The app port listens on this machine only.** Set `BIND_ADDRESS` if a proxy on another host forwards to it. (Romain G.)
- **Reader sessions last as long as their share.** Set `READER_SESSION_TTL`, in days, to end them sooner. (Romain G.)
- **SvelteKit 3.** `ORIGIN`, `ADDRESS_HEADER` and `BODY_SIZE_LIMIT` keep working. (Romain G.)
- **The workspace works on a phone.** The navigation moves above the page, which gets the full width. (Romain G.)

### Fixed

- **A table no longer guesses which column names its rows** when several could: it asks you to choose. A guess could compare the wrong rows. (Romain G.)
- **Remapping one field of a block keeps its data** while others still have to be remapped. (Romain G.)
- **Row links stay on their row at a refill**, even when nothing names the rows and the data is the same. (Romain G.)
- **A skeleton saved from a report no longer carries its former figures.** (Romain G.)
- **The editor waits while the AI writes.** What you typed during a generation was lost when it ended. (Romain G.)
- **A drift warning disappears with the field it was about**, instead of staying until the next refill. (Romain G.)
- **Table figures line up on the right**, those of a CSV included, and a change reads the same whether it goes up or down: the colour suggested a judgement nobody made. (Romain G.)
- **"What changed" no longer calls a refilled block edited**, nor a changed block unchanged. (Romain G.)
- **The presenter's Previous and Next buttons stay on screen.** (Romain G.)
- **On a phone, the contents button no longer covers the section title.** (Romain G.)

### Security

- **Removing a recipient ends their access at once**, even if they had already verified. (Romain G.)
- **Email scanners that open links do not use them up**, and cannot sign in with them. (Romain G.)
- **A closed link gives nothing away.** Expired, revoked and unknown links show the same page. (Romain G.)
- **Sign-in, verification, API and AI calls are rate limited**, by address and overall. (Romain G.)
- **Files are bounded.** 50 MB, 10,000 rows and one million cells for a data set, 10 MB for an image, 1 MB for a report. (Romain G.)
- **No link, token or document content in the logs.** (Romain G.)
- **A small image, scanned at every build**, running without root and without npm. (Romain G.)
