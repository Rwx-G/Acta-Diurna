# Writing reports

This page follows one report from its first version to its next issue, in the workspace.
Scripts can do most of it through the [REST API](api.md), and agents over [MCP](mcp.md).

## Create

**New report** opens the editor on an empty draft. You can also start from a skeleton, or,
when AI is configured, from an outline written by the model.

The report is on the left. The pane on the right shows the settings of the selected section
or block; choose **Preview** there to see the report as readers will. Add blocks and
sections, and drag them by their handle or use the move buttons. Changes are saved as you
type. Ctrl+Z and Ctrl+Y undo and redo within the tab.

If the report was changed elsewhere in the meantime, the save is refused rather than
overwriting it. **Reload latest** then loads the other version and discards your unsaved
edits: copy what you want to keep first.

## Fill with data

1. Upload a CSV or JSON file in **Data sets**.
2. In the editor, under **Bind data**, choose a table, chart or KPI and the data set. Say
   which column, axis or value each field fills, then **Bind block**.
3. When a new file arrives, upload it, choose it under **Refill**, then **Rebind from this
   data set**. Each block says whether it was filled, and proposes the closest field for
   one that no longer matches.

Use the same column names from one file to the next and there is nothing to remap.

## Choose what readers see

- **Section audiences** and **Block audiences** limit an element to some reading levels. Do
  not use them to hide anything confidential: every level is sent to the reader.
- **Placement** puts a section in the main flow, in the annexes, or on a detail page that
  only opens from a link in the report.
- **Speaker notes** appear only in the presenter view, which **Present** opens on a published
  report. It shows your notes: share the reader page on the screen, not this one.

## Publish and share

Publishing freezes a copy of the report: that copy is what readers get. To correct a
published report, unpublish it, edit and publish again. Its links stop working in between
and work again afterwards.

Create links on the **Share** page, with an expiry date in UTC if you want one. Whether
readers must prove their email address depends on the
[mode of the instance](configuration.md#authentication-modes-single-vs-multi-author). When
they must, a link is either **Restricted** to the addresses you list, or **Open** to anyone
who verifies an address.

## The next issue

1. **Duplicate** the published report. The copy remembers which issue it follows.
2. Refill it with the new data and adjust the text.
3. Publish.

Readers of the new issue then see how the figures moved:

- a KPI block with a single figure, filled from data, shows its change without any setting;
- a table shows it for each column where **Changes** is ticked. Rows are matched by the only
  column of words. When there are several, choose one under **Recognize each row by**: a
  name or an identifier, because repeated values are not compared;
- **Show changes to readers** adds a summary of the sections that changed.

The changes are computed when you publish, against the previous issue as it was published.
That issue must therefore still be published, and the preview does not show them. For the
same reason, only a draft that no later issue follows can be deleted.

To reuse a structure without its history, use **Save as skeleton** instead.
