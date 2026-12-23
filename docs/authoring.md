# Writing reports

This page follows one report from its first version to its next issue, in the workspace.
Scripts can do most of it through the [REST API](api.md), and agents over [MCP](mcp.md).

## Create

**New report** opens the editor on an empty draft. You can also start from a skeleton, or,
when AI is configured, from an outline written by the model.

The editor shows the report on one side and a live preview on the other. Add blocks and
sections, drag them by their handle or use the move buttons, and select one to edit it.
Changes are saved as you type. Ctrl+Z and Ctrl+Y undo and redo within the tab.

If the report was changed elsewhere in the meantime, the save is refused rather than
overwriting it, and **Reload latest** loads the other version.

## Fill with data

1. Upload a CSV or JSON file in **Data sets**.
2. In a table, chart or KPI, map the fields of the file to the block.
3. When a new file arrives, use **Refill** in the editor. Each block says whether it was
   filled, and proposes the closest field for one that no longer matches.

Use the same column names from one file to the next and there is nothing to remap.

## Choose what readers see

- **Audiences** on a section or block limit it to some reading levels. Do not use them to
  hide anything confidential: every level is sent to the reader.
- **Placement** puts a section in the main flow, in the annexes, or on a detail page that
  only opens from a link in the report.
- **Speaker notes** appear only in your presenter view.

## Publish and share

Publishing freezes a copy of the report: that copy is what readers get. To correct a
published report, unpublish it, edit and publish again. Its links stop working in between
and work again afterwards.

Create links on the **Share** page. Whether readers must prove their email address depends
on the [mode of the instance](configuration.md#authentication-modes-single-vs-multi-author).

## The next issue

1. **Duplicate** the published report. The copy remembers which issue it follows.
2. Refill it with the new data and adjust the text.
3. Publish.

Readers of the new issue then see how the figures moved:

- a KPI filled from data shows its change without any setting;
- a table shows it for each column where **Changes** is ticked. Rows are matched by the
  first text column, or by the one you pick under "Match rows with the previous issue by".
  Pick one whose value is unique, such as a name or an identifier: repeated values are not
  compared;
- **Show changes to readers** adds a summary of the sections that changed.

The changes are computed when you publish, against the previous issue as it was published.
That issue must therefore still be published, and the preview does not show them.

To reuse a structure without its history, use **Save as skeleton** instead.
