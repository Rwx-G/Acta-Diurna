<p align="center">
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="docs/assets/logo-dark.svg">
    <img src="docs/assets/logo.svg" alt="Acta Diurna" width="128">
  </picture>
  <h1 align="center">Acta Diurna</h1>
  <p align="center"><strong>A self-hosted, AI-native reporting platform that serves reports as polished web documents</strong></p>
</p>

<p align="center">
  <a href="LICENSE"><img src="https://img.shields.io/badge/license-Apache%202.0-blue.svg" alt="License"></a>
  <img src="https://img.shields.io/badge/version-0.17.0-brightgreen.svg" alt="Version">
  <img src="https://img.shields.io/badge/SvelteKit-Svelte%205%20%2B%20TS-FF3E00.svg" alt="SvelteKit">
  <img src="https://img.shields.io/badge/Node-24-339933.svg" alt="Node">
  <img src="https://img.shields.io/badge/PostgreSQL-16%2B-336791.svg" alt="PostgreSQL">
  <img src="https://img.shields.io/badge/deploy-docker%20compose-2496ED.svg" alt="Docker">
</p>

---

Acta Diurna replaces the slide deck for recurring reports. A report is one versioned JSON document, served as a web page: readers open it from a link and read it on their own, or you present it fullscreen in a meeting. Build it once, refill it with fresh data each cycle.

You write reports in the browser, through the REST API, or by letting an AI agent do it over MCP. All three go through the same validation. *Acta Diurna* were the daily public gazettes of ancient Rome.

<p align="center">
  <img src="docs/screenshots/hero.png" alt="A weekly operations report in a browser window, with four key figures and a line chart, and the same report on a phone with a table and a bar chart" width="100%"><br>
  <em>A report, as its readers see it. <a href="docs/tour.md">More screenshots</a></em>
</p>

## Features

The full list is in [docs/features.md](docs/features.md).

- **Reading** - slides and scrolling in one page, keyboard and touch navigation, three reading levels, drill-down detail pages, presenter view, four themes, WCAG AAA content. [More](docs/features.md#reading)
- **Blocks** - text, tables, charts, KPIs and images, plus comparison matrices, timelines, callouts, card grids, code and more, coloured by scales you declare once. [More](docs/features.md#blocks)
- **Editor** - a visual editor with live preview, drag and drop, autosave and undo. [docs/authoring.md](docs/authoring.md)
- **Data** - CSV and JSON files, uploaded or pushed, fill the tables, charts and KPIs, and a refill reports every field that no longer matches. [More](docs/features.md#data)
- **Recurring reports** - each issue knows the previous one: changes on KPIs and table figures, a view of what changed for you, and a summary for readers if you want one. [More](docs/features.md#recurring-reports)
- **AI** - an MCP server for agents, and drafting from an outline you approve, on the model endpoint you choose. [docs/mcp.md](docs/mcp.md)
- **Sharing** - links that can expire, be restricted to named recipients and be revoked at once, email verification without reader accounts, an access history. [More](docs/features.md#sharing)
- **Self-hosted** - one container and PostgreSQL. No third-party assets, and no outbound call you did not configure. [docs/security.md](docs/security.md)

## Quick Start

You need Docker with the Compose plugin.

```bash
git clone https://github.com/Rwx-G/Acta-Diurna.git && cd Acta-Diurna
cp .env.example .env
```

Fill three values in `.env`: `SESSION_SECRET` and `POSTGRES_PASSWORD`, each with the output of `openssl rand -hex 32`, and `AUTHOR_PASSWORD_HASH`, between single quotes, with the output of:

```bash
docker compose run --rm --no-deps --build --entrypoint node app scripts/hash-password.ts
```

Then start it and open `http://localhost:3000`:

```bash
docker compose up -d --build
```

This gives one author and a port open to this machine only. [Installation](docs/installation.md) covers the next steps: HTTPS, email, upgrades.

## Documentation

| Page | What it covers |
|------|----------------|
| [Tour in pictures](docs/tour.md) | The report, the editor, presenting and sharing, on screen |
| [Installation](docs/installation.md) | First install, next steps, upgrades |
| [Configuration](docs/configuration.md) | Single and multi-author modes, email, AI, sessions, retention |
| [Deployment](docs/ops/deployment.md) | HTTPS and reverse proxy, body size, secrets, several replicas |
| [Backup and restore](docs/ops/backup.md) | What to back up, and how to restore it |
| [Migrations](docs/ops/migrations.md) | What happens to the database at an upgrade, and recovery |
| [Features](docs/features.md) | Every feature, by area |
| [Writing reports](docs/authoring.md) | From an empty report to a recurring one, in the workspace |
| [REST API](docs/api.md) | Tokens, conventions, a worked example |
| [MCP server](docs/mcp.md) | Connecting an agent, and what it can do |
| [Security](docs/security.md) | What is protected, how, and what is not |
| [Architecture](docs/architecture.md) | How the code is organised, and its boundaries |
| [Roadmap](docs/roadmap.md) | What may come next, and what will not |
| [Changelog](CHANGELOG.md) | Notable changes |

## Architecture

A SvelteKit application on Node, over PostgreSQL. One service layer serves the workspace, the REST API, the MCP server and the readers, so a rule holds whichever way a report is written. [docs/architecture.md](docs/architecture.md) describes the modules.

## Not Supported

Excel files (export to CSV), PDF or PowerPoint export, and scheduled emails. The [roadmap](docs/roadmap.md#not-supported) gives the alternatives.

## Contributing

Setup, tests and conventions are in [CONTRIBUTING.md](CONTRIBUTING.md). Report bugs on [GitHub Issues](https://github.com/Rwx-G/Acta-Diurna/issues).

## Security

Report a vulnerability privately, as [SECURITY.md](SECURITY.md) describes, never in a public issue.

## License

Apache-2.0 - see [LICENSE](LICENSE).

Author: Rwx-G
