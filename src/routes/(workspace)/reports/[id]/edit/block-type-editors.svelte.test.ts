import { describe, expect, it, vi } from 'vitest';
import { render } from 'vitest-browser-svelte';
import type { ChartBlock, ImageBlock, KpiBlock, TableBlock } from '#lib/schema/index.ts';
import ChartBlockEditor from './ChartBlockEditor.svelte';
import ImageBlockEditor from './ImageBlockEditor.svelte';
import KpiBlockEditor from './KpiBlockEditor.svelte';
import TableBlockEditor from './TableBlockEditor.svelte';

// These cover branches the monolithic BlockEditor never exercised directly:
// the table column-rename row migration, the kpi trend select, and the chart
// y-value finite guard. Story 10.3 adds the per-type grid/series/item reorder,
// the chart label fields, and the in-place image asset reference. Each mutates the
// bound block object in place; the test reads the same object reference back.

describe('TableBlockEditor renameColumnKey', () => {
	it('migrates static row values when a column key is renamed', async () => {
		// $state so the editor's bind: target is reactive (the component declares
		// block = $bindable()); the proxy reads back the in-place mutations.
		const block: TableBlock = $state({
			type: 'table',
			id: 'metrics',
			columns: [
				{ key: 'region', label: 'Region' },
				{ key: 'value', label: 'Value' }
			],
			rows: [{ region: 'EU', value: '42' }]
		});
		const { getByLabelText } = await render(TableBlockEditor, { block, onEdit: vi.fn() });

		await getByLabelText('Column 1 key').fill('area');

		expect(block.columns[0].key).toBe('area');
		// The renamed column carries its row value across; nothing is orphaned.
		expect(block.rows?.[0]).toEqual({ area: 'EU', value: '42' });
		expect('region' in (block.rows?.[0] ?? {})).toBe(false);
	});
});

describe('TableBlockEditor duplicate column keys (data-loss guard)', () => {
	it('does not clobber another column when a key is renamed onto an existing key', async () => {
		// Renaming "value" -> "region" would, without the guard, overwrite the region
		// column's cells across every row (rows are keyed by column key). The guard
		// no-ops the rename and keeps both columns' data intact.
		const block: TableBlock = $state({
			type: 'table',
			id: 'metrics',
			columns: [
				{ key: 'region', label: 'Region' },
				{ key: 'value', label: 'Value' }
			],
			rows: [{ region: 'EU', value: '42' }]
		});
		const { getByLabelText } = await render(TableBlockEditor, { block, onEdit: vi.fn() });

		await getByLabelText('Column 2 key').fill('region');

		// The rename was rejected: the second column keeps its own key, and the first
		// column's row data ("EU") is untouched - nothing was overwritten.
		expect(block.columns.map((column) => column.key)).toEqual(['region', 'value']);
		expect(block.rows?.[0]).toEqual({ region: 'EU', value: '42' });
	});

	it('surfaces the duplicate-key collision as an inline alert', async () => {
		const block: TableBlock = $state({
			type: 'table',
			id: 'metrics',
			columns: [
				{ key: 'region', label: 'Region' },
				{ key: 'value', label: 'Value' }
			],
			rows: [{ region: 'EU', value: '42' }]
		});
		const { getByLabelText, getByRole } = await render(TableBlockEditor, {
			block,
			onEdit: vi.fn()
		});

		await getByLabelText('Column 2 key').fill('region');

		await expect.element(getByRole('alert')).toBeInTheDocument();
	});

	it('generates a collision-free key for an added column (never a stale counter key)', async () => {
		const block: TableBlock = $state({
			type: 'table',
			id: 'metrics',
			columns: [
				{ key: 'a', label: 'A' },
				{ key: 'b', label: 'B' }
			],
			rows: [{ a: '1', b: '2' }]
		});
		const { getByRole } = await render(TableBlockEditor, { block, onEdit: vi.fn() });

		await getByRole('button', { name: 'Add column' }).click();

		const keys = block.columns.map((column) => column.key);
		expect(new Set(keys).size).toBe(keys.length);
		// The added column carries a fresh UUID key, not a `column-N` counter that could
		// collide with a key freed by an earlier delete.
		expect(keys[2]).not.toBe('column-3');
		expect(keys[2]).toMatch(/^[0-9a-f-]+$/);
	});
});

describe('disabled at the min boundary', () => {
	it('disables the table column Remove control when only one column remains', async () => {
		const block: TableBlock = $state({
			type: 'table',
			id: 'metrics',
			columns: [{ key: 'only', label: 'Only' }],
			rows: [{ only: 'x' }]
		});
		const { getByRole } = await render(TableBlockEditor, { block, onEdit: vi.fn() });

		await expect.element(getByRole('button', { name: 'Remove column 1' })).toBeDisabled();
	});
});

describe('KpiBlockEditor trend', () => {
	it('deletes the trend field when the selection is cleared to "no trend"', async () => {
		const block: KpiBlock = $state({
			type: 'kpi',
			id: 'numbers',
			items: [{ label: 'Uptime', value: '99.9', trend: 'up' }]
		});
		const { getByLabelText } = await render(KpiBlockEditor, { block, onEdit: vi.fn() });

		await getByLabelText('KPI 1 trend').selectOptions('');

		expect('trend' in block.items![0]).toBe(false);
	});
});

describe('ChartBlockEditor y guard', () => {
	it('stores a finite 0 when a point y is cleared to a non-numeric value', async () => {
		const block: ChartBlock = $state({
			type: 'chart',
			id: 'trendline',
			kind: 'line',
			series: [{ name: 'Series 1', points: [{ x: 'Q1', y: 5 }] }]
		});
		const { getByLabelText } = await render(ChartBlockEditor, { block, onEdit: vi.fn() });

		// Clearing a number input yields valueAsNumber NaN; the guard keeps y finite.
		await getByLabelText('Series 1 point 1 y').fill('');

		expect(block.series![0].points[0].y).toBe(0);
		expect(Number.isFinite(block.series![0].points[0].y)).toBe(true);
	});
});

describe('TableBlockEditor reorder', () => {
	it('reorders columns with the move-left control, carrying the header config', async () => {
		const block: TableBlock = $state({
			type: 'table',
			id: 'metrics',
			columns: [
				{ key: 'region', label: 'Region' },
				{ key: 'value', label: 'Value' }
			],
			rows: [{ region: 'EU', value: '42' }]
		});
		const { getByRole } = await render(TableBlockEditor, { block, onEdit: vi.fn() });

		await getByRole('button', { name: 'Move column 2 left' }).click();

		expect(block.columns.map((column) => column.key)).toEqual(['value', 'region']);
		// The row data is keyed by column key, so reordering columns leaves the values
		// attached to their keys - nothing is orphaned.
		expect(block.rows?.[0]).toEqual({ region: 'EU', value: '42' });
	});

	it('reorders rows with the move-down control', async () => {
		const block: TableBlock = $state({
			type: 'table',
			id: 'metrics',
			columns: [{ key: 'region', label: 'Region' }],
			rows: [{ region: 'EU' }, { region: 'US' }]
		});
		const { getByRole } = await render(TableBlockEditor, { block, onEdit: vi.fn() });

		await getByRole('button', { name: 'Move row 1 down' }).click();

		expect(block.rows).toEqual([{ region: 'US' }, { region: 'EU' }]);
	});
});

describe('ChartBlockEditor labels and reorder', () => {
	it('sets an axis label and omits it when cleared', async () => {
		const block: ChartBlock = $state({
			type: 'chart',
			id: 'trendline',
			kind: 'bar',
			series: [{ name: 'Series 1', points: [] }]
		});
		const { getByLabelText } = await render(ChartBlockEditor, { block, onEdit: vi.fn() });

		await getByLabelText('X-axis label (optional)').fill('Quarter');
		expect(block.xAxisLabel).toBe('Quarter');

		await getByLabelText('X-axis label (optional)').fill('');
		expect('xAxisLabel' in block).toBe(false);
	});

	it('reorders series with the move-down control', async () => {
		const block: ChartBlock = $state({
			type: 'chart',
			id: 'trendline',
			kind: 'line',
			series: [
				{ name: 'First', points: [] },
				{ name: 'Second', points: [] }
			]
		});
		const { getByRole } = await render(ChartBlockEditor, { block, onEdit: vi.fn() });

		await getByRole('button', { name: 'Move series 1 down' }).click();

		expect(block.series!.map((series) => series.name)).toEqual(['Second', 'First']);
	});
});

describe('KpiBlockEditor reorder', () => {
	it('reorders items with the move-down control', async () => {
		const block: KpiBlock = $state({
			type: 'kpi',
			id: 'numbers',
			items: [
				{ label: 'Uptime', value: '99.9' },
				{ label: 'Latency', value: '120' }
			]
		});
		const { getByRole } = await render(KpiBlockEditor, { block, onEdit: vi.fn() });

		await getByRole('button', { name: 'Move KPI 1 down' }).click();

		expect(block.items!.map((item) => item.label)).toEqual(['Latency', 'Uptime']);
	});
});

describe('ImageBlockEditor fields', () => {
	it('edits the asset reference in place and signals an edit', async () => {
		const block: ImageBlock = $state({ type: 'image', id: 'figure', assetId: '', alt: 'A chart' });
		const onEdit = vi.fn();
		const { getByLabelText } = await render(ImageBlockEditor, { block, onEdit });

		const assetId = '0190c0de-0000-7000-8000-000000000000';
		await getByLabelText('Asset reference').fill(assetId);

		expect(block.assetId).toBe(assetId);
		expect(onEdit).toHaveBeenCalled();
	});

	it('edits the required alt text in place', async () => {
		const block: ImageBlock = $state({ type: 'image', id: 'figure', assetId: '', alt: '' });
		const { getByLabelText } = await render(ImageBlockEditor, { block, onEdit: vi.fn() });

		await getByLabelText('Alt text (required)').fill('A quarterly revenue chart');

		expect(block.alt).toBe('A quarterly revenue chart');
	});

	it('uploads the chosen file and points the block at the stored image', async () => {
		const id = '0190c0de-0000-7000-8000-000000000000';
		const fetchMock = vi
			.spyOn(window, 'fetch')
			.mockResolvedValue(Response.json({ asset: { id } }, { status: 201 }));
		const block: ImageBlock = $state({ type: 'image', id: 'figure', assetId: '', alt: '' });
		const onEdit = vi.fn();
		const { getByLabelText, getByText } = await render(ImageBlockEditor, { block, onEdit });

		await getByLabelText('Image file').upload(new File(['x'], 'été.png', { type: 'image/png' }));

		await expect.element(getByText('été.png uploaded.')).toBeVisible();
		expect(block.assetId).toBe(id);
		expect(onEdit).toHaveBeenCalled();
		const headers = fetchMock.mock.calls[0][1]?.headers as Record<string, string>;
		expect(headers['x-filename']).toBe(encodeURIComponent('été.png'));
		fetchMock.mockRestore();
	});

	it('shows why an upload was refused and keeps the current image', async () => {
		const fetchMock = vi
			.spyOn(window, 'fetch')
			.mockResolvedValue(Response.json({ detail: 'Not a supported image.' }, { status: 415 }));
		const block: ImageBlock = $state({ type: 'image', id: 'figure', assetId: 'kept', alt: '' });
		const { getByLabelText, getByRole } = await render(ImageBlockEditor, {
			block,
			onEdit: vi.fn()
		});

		await getByLabelText('Image file').upload(new File(['x'], 'a.svg'));

		await expect.element(getByRole('alert')).toHaveTextContent('Not a supported image.');
		expect(block.assetId).toBe('kept');
		fetchMock.mockRestore();
	});
});

describe('TableBlockEditor changes since the previous issue', () => {
	it('offers the row key once a column shows changes, and keeps it valid', async () => {
		const block: TableBlock = $state({
			type: 'table',
			id: 'metrics',
			columns: [
				{ key: 'region', label: 'Region' },
				{ key: 'value', label: 'Value' }
			],
			rows: [{ region: 'EU', value: '42' }],
			binding: {
				fields: [{ name: 'region', type: 'string', slot: { role: 'column', order: 0 } }]
			}
		});
		const { getByLabelText } = await render(TableBlockEditor, { block, onEdit: vi.fn() });
		const rowKey = getByLabelText('Recognize each row by');
		await expect.element(rowKey).not.toBeInTheDocument();

		await getByLabelText('Column 2 shows changes').click();
		expect(block.columns[1].showChange).toBe(true);
		await rowKey.selectOptions('region');
		expect(block.rowKey).toBe('region');

		// A rename reaches the row key and the binding, so the next refill still matches.
		await getByLabelText('Column 1 key').fill('area');
		expect(block.rowKey).toBe('area');
		expect(block.binding?.fields[0].slot?.key).toBe('area');
	});

	it('asks which column names the rows when it cannot tell', async () => {
		const block: TableBlock = $state({
			type: 'table',
			id: 'scores',
			columns: [
				{ key: 'team', label: 'Team' },
				{ key: 'person', label: 'Person' },
				{ key: 'score', label: 'Score', showChange: true }
			],
			rows: [{ team: 'Core', person: 'Bob', score: 5 }]
		});
		const { getByLabelText, getByText } = await render(TableBlockEditor, {
			block,
			onEdit: vi.fn()
		});
		await expect.element(getByText(/No single column names the rows/)).toBeVisible();

		await getByLabelText('Recognize each row by').selectOptions('person');
		expect(block.rowKey).toBe('person');
		await expect.element(getByText(/No single column names the rows/)).not.toBeInTheDocument();
	});

	it('unmaps a removed column, so a refill does not bring it back', async () => {
		const block: TableBlock = $state({
			type: 'table',
			id: 'metrics',
			columns: [
				{ key: 'region', label: 'Region' },
				{ key: 'value', label: 'Value' }
			],
			binding: {
				fields: [
					{ name: 'region', type: 'string', slot: { role: 'column' } },
					{ name: 'amount', type: 'number', slot: { role: 'column', key: 'value' } }
				]
			}
		});
		const { getByRole } = await render(TableBlockEditor, { block, onEdit: vi.fn() });
		await getByRole('button', { name: 'Remove column 2' }).click();
		expect(block.binding?.fields.map((field) => field.slot?.role)).toEqual(['column', undefined]);
	});
});
