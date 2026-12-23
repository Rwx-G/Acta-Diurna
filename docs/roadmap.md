# Roadmap

What has shipped is in the [changelog](../CHANGELOG.md). Everything planned so far is done;
open technical items, if any, are in the [backlog](backlog.md).

## Under consideration

Ideas without a date or a design: reading statistics, blocks shared between reports, SQL data
sources, spaces shared by a team.

## Not supported

- **Excel files.** Export the sheet to CSV.
- **PDF and PowerPoint export.** The report is the page: readers open it from a link, and you
  present it from the browser.
- **Scheduled emails.** Trigger a refill and a publish from your own scheduler through the
  [API](api.md#a-recurring-report-from-a-script), and send the link with the tool you already
  use.
- **A default AI provider.** The instance never calls a model you did not choose.
