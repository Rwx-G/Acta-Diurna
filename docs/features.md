# Features

How to use them is in [Writing reports](authoring.md).

## Reading

- **Slides and scroll.** Sections are fullscreen slides, and long content scrolls inside
  its section. Arrow keys, Page Up / Down, Home, End, space and swipes move between
  sections, `T` opens the contents, `F` goes fullscreen. A section can be linked to.
- **Reading levels.** At the start of the report, the reader chooses summary, full or
  technical. Levels are for comfort, not confidentiality: every level is in the page.
- **Detail pages.** A phrase, a table row or a matrix finding can open a page hidden from
  the main flow, with a way back to where the reader was. A link to a missing page is
  refused when the report is saved.
- **Presenter view.** A page for you alone shows the current section, your private notes, the
  next section and a timer. It does not drive the readers' page. Notes are removed on the
  server before a reader gets the report.
- **Themes.** Four built-in themes, chosen per report. Fonts are served by the instance.
- **Data freshness.** A block filled from data says which date the data is from.
- **Accessible and light.** Report content meets WCAG AAA contrast, and colour is never the
  only signal. Charts are drawn on the server. Accessibility and the amount of JavaScript
  sent to readers are both checked on every change.

## Blocks

- **Core**: text, table, chart, KPI, image (PNG, JPEG, GIF or WebP).
- **Analysis**: comparison matrix (findings by source), set membership (which sources
  overlap, derived from a matrix), field grid, legend, chips.
- **Layout and emphasis**: callouts, card grids, lists and steps, timelines, code.
- **Scales.** Severities, statuses or sources get a label and a colour once per document.
  Matrices, legends, badges, timelines and table columns all use them.

The exact fields of each block are in the published schema, at `/api/v1/schema`.

## Data

- CSV and JSON, uploaded in the workspace or pushed through the API or MCP: up to 50 MB,
  10,000 rows and one million cells per file.
- Fields are mapped to the columns of a table, the axes of a chart or the value of a KPI.
- With the next file, one action refills every block; data pushed to a report through the API
  or MCP refills it at once. A field that was renamed or is missing is reported with the
  closest match, and remapped in one step.
- Column labels, formatting and row links survive a refill.

## Recurring reports

- **Next issue.** Duplicating a report starts its next issue and remembers the previous one.
- **Skeletons.** Any report can be saved as a skeleton: structure, wording and mappings
  without the figures.
- **Changes on figures.** A KPI block with a single figure, filled from data, shows its change
  since the previous published issue. So does each number of a table column when you ask for it; rows are
  matched by a key column, so sorting does not matter. When there is nothing sure to
  compare with, nothing is shown.
- **What changed.** The workspace lists the sections and blocks added, removed, moved or
  edited between two issues. A shorter summary can be shown to readers; it is off by
  default and follows their reading level.

## AI

- **MCP server.** An agent can read the schema, write reports, push data and publish. See
  [MCP server](mcp.md).
- **Outline first.** The model proposes an outline from your intent. You edit and approve
  it, and only then does the model write the draft.
- **Your endpoint.** Any OpenAI-compatible endpoint, local or remote. Nothing is configured
  by default, and an explicit second setting is needed before any call.

## Sharing

- **Links** can carry an expiry date and be revoked, which also ends open sessions.
- **With email configured**, readers prove their address by a link sent to them. A share can
  be restricted to named recipients, and the instance to chosen email domains. Mail
  scanners that open links do not use them up.
- **Without email**, anyone who has the link can read the report.
- **Access history.** Who opened which report and when, with a retention period you choose.
- Expired, revoked and unknown links all show the same page, and readers' pages ask search
  engines not to index them.

## Authors

One author with a password, or several authors who sign in by email, each with their own
reports, data, shares and tokens. The email configuration decides: see
[Configuration](configuration.md#authentication-modes-single-vs-multi-author).
