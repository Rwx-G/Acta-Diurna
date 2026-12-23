import { describe, expect, it } from 'vitest';
import { render } from 'vitest-browser-svelte';
import type { Scales, TableBlock as TableBlockType } from '#lib/schema/index.ts';
import TableBlock from './TableBlock.svelte';

const scales: Scales = [
	{
		key: 'status',
		label: 'Status',
		kind: 'nominal',
		entries: [
			{ key: 'done', label: 'Done' },
			{ key: 'in-progress', label: 'In progress' },
			{ key: 'blocked', label: 'Blocked', color: '#7a2e3a' }
		]
	}
];

function formattedTable(overrides: Partial<TableBlockType> = {}): TableBlockType {
	return {
		type: 'table',
		id: 'requirements',
		columns: [
			{ key: 'name', label: 'Requirement' },
			{ key: 'state', label: 'Status', scaleRef: 'status' }
		],
		rows: [
			{ name: 'Login', state: 'done' },
			{ name: 'Audit log', state: 'blocked' }
		],
		...overrides
	};
}

function plainTable(overrides: Partial<TableBlockType> = {}): TableBlockType {
	return {
		type: 'table',
		id: 'plain',
		columns: [
			{ key: 'name', label: 'Name' },
			{ key: 'count', label: 'Count' }
		],
		rows: [{ name: 'Alpha', count: 3 }],
		...overrides
	};
}

describe('TableBlock conditional formatting (7.5)', () => {
	it('renders a scaleRef column as scale-driven badges (colour + label from the scale)', async () => {
		const { container } = await render(TableBlock, { block: formattedTable(), scales });
		const badges = Array.from(container.querySelectorAll('.badge')) as HTMLElement[];
		expect(badges.map((b) => b.textContent?.trim())).toEqual(['Done', 'Blocked']);
		// done index 0 -> categorical token; blocked -> explicit author hex.
		expect(badges[0].getAttribute('style')).toContain('--badge-color: #66023c');
		expect(badges[1].getAttribute('style')).toContain('--badge-color: #7a2e3a');
	});

	it('renders non-scaleRef columns as plain escaped text', async () => {
		const { container } = await render(TableBlock, { block: formattedTable(), scales });
		const firstColumnCells = Array.from(container.querySelectorAll('tbody tr td:first-child')).map(
			(td) => td.textContent?.trim()
		);
		expect(firstColumnCells).toEqual(['Login', 'Audit log']);
		// The plain cells carry no badge.
		expect(container.querySelector('tbody tr td:first-child .badge')).toBeNull();
	});

	it('renders the badge label not the raw cell key, so colour is never the sole signal (AAA)', async () => {
		const { container } = await render(TableBlock, { block: formattedTable(), scales });
		// The cell value is the entry KEY ("done"); the displayed text is the LABEL.
		expect(container.textContent).toContain('Done');
		expect(container.textContent).not.toContain('done');
	});

	it('renders a blank cell (no badge) for an empty value in a scaleRef column', async () => {
		const block = formattedTable({
			rows: [
				{ name: 'Login', state: 'done' },
				{ name: 'Audit log', state: '' }
			]
		});
		const { container } = await render(TableBlock, { block, scales });
		expect(container.querySelectorAll('.badge').length).toBe(1);
	});

	it('escapes an HTML-looking label from the scale instead of rendering it (XSS rule)', async () => {
		const evil: Scales = [
			{
				key: 'status',
				label: 'Status',
				entries: [{ key: 'done', label: '<script>alert(1)</script>' }]
			}
		];
		const { container } = await render(TableBlock, {
			block: formattedTable({ rows: [{ name: 'Login', state: 'done' }] }),
			scales: evil
		});
		expect(container.querySelector('script')).toBeNull();
		expect(container.textContent).toContain('<script>alert(1)</script>');
	});
});

describe('TableBlock additivity (existing table unchanged)', () => {
	it('renders a table with no scaleRef column as plain text, no badges', async () => {
		const { container } = await render(TableBlock, { block: plainTable(), scales });
		expect(container.querySelectorAll('.badge').length).toBe(0);
		const cells = Array.from(container.querySelectorAll('tbody td')).map((td) =>
			td.textContent?.trim()
		);
		expect(cells).toEqual(['Alpha', '3']);
	});

	it('keeps the numeric right-align class on a plain numeric cell', async () => {
		const { container } = await render(TableBlock, { block: plainTable(), scales });
		expect(container.querySelector('tbody td.numeric')?.textContent?.trim()).toBe('3');
	});

	it('renders identically whether scales are passed or not when no column is formatted', async () => {
		const withScales = (await render(TableBlock, { block: plainTable(), scales })).container
			.innerHTML;
		const withoutScales = (await render(TableBlock, { block: plainTable() })).container.innerHTML;
		expect(withScales).toBe(withoutScales);
	});

	it('shows the FR16 data-as-of caption when the binding carries a timestamp (Story 6.4)', async () => {
		const { container } = await render(TableBlock, {
			block: plainTable({
				binding: {
					dataSetId: 'ds-1',
					dataAsOf: '2026-06-08T09:30:00.000Z',
					fields: [{ name: 'name', type: 'string' }]
				}
			})
		});
		expect(container.querySelector('.data-as-of')?.textContent?.trim()).toBe(
			'Data as of 8 Jun 2026'
		);
	});

	it('omits the data-as-of caption when the table is not data-bound (static rows)', async () => {
		const { container } = await render(TableBlock, { block: plainTable() });
		expect(container.querySelector('.data-as-of')).toBeNull();
	});

	it('omits the data-as-of caption when the binding carries no timestamp', async () => {
		const { container } = await render(TableBlock, {
			block: plainTable({
				binding: { dataSetId: 'ds-1', fields: [{ name: 'name', type: 'string' }] }
			})
		});
		expect(container.querySelector('.data-as-of')).toBeNull();
	});
});

describe('TableBlock row internal links (Epic 11)', () => {
	it('renders a per-row linkTo as an in-page anchor in the first cell (#section-id)', async () => {
		const block = plainTable({ rowLinks: ['finding-detail'] });
		const { container } = await render(TableBlock, { block });
		const link = container.querySelector('tbody tr td:first-child a.row-link');
		expect(link?.getAttribute('href')).toBe('#finding-detail');
		expect(link?.getAttribute('data-internal-link')).toBe('finding-detail');
		expect(link?.textContent?.trim()).toBe('Alpha');
	});

	it('links only the rows with a non-null rowLinks slot', async () => {
		const block = plainTable({
			rows: [
				{ name: 'Alpha', count: 1 },
				{ name: 'Beta', count: 2 }
			],
			rowLinks: [null, 'beta-detail']
		});
		const { container } = await render(TableBlock, { block });
		const links = container.querySelectorAll('a.row-link');
		expect(links.length).toBe(1);
		expect(links[0].getAttribute('href')).toBe('#beta-detail');
		expect(links[0].textContent?.trim()).toBe('Beta');
	});

	it('builds the row anchor href as # + the section id only, never a scriptable URL', async () => {
		const block = plainTable({ rowLinks: ['detail-1'] });
		const { container } = await render(TableBlock, { block });
		const href = container.querySelector('a.row-link')?.getAttribute('href');
		expect(href).toBe('#detail-1');
		expect(href).not.toMatch(/^[a-z]+:/i);
	});

	it('renders byte-identically to a no-rowLinks table when rowLinks is absent (additivity)', async () => {
		const withLinks = (await render(TableBlock, { block: plainTable({ rowLinks: undefined }) }))
			.container.innerHTML;
		const withoutLinks = (await render(TableBlock, { block: plainTable() })).container.innerHTML;
		expect(withLinks).toBe(withoutLinks);
		expect(withoutLinks).not.toContain('row-link');
	});
});

describe('TableBlock changes since the previous issue', () => {
	it('shows the change under the figure it belongs to, and nothing elsewhere', async () => {
		const block = plainTable({
			columns: [
				{ key: 'name', label: 'Name' },
				{ key: 'open', label: 'Open', showChange: true }
			],
			rows: [
				{ name: 'Core', open: '5' },
				{ name: 'Data', open: 7 }
			],
			priorValues: [{ open: 10 }, null]
		});
		const { container } = await render(TableBlock, { block });
		const cells = Array.from(container.querySelectorAll('tbody td:last-child'));
		expect(cells[0].querySelector('.cell-change.down')?.textContent).toContain('-5 (-50%)');
		expect(cells[1].querySelector('.cell-change')).toBeNull();
		expect(container.textContent).toContain('Changes are against the previous issue.');
	});

	it('shows the change of a linked first cell, and says so when nothing moved', async () => {
		const block = plainTable({
			columns: [
				{ key: 'count', label: 'Count', showChange: true },
				{ key: 'name', label: 'Name' }
			],
			rows: [{ name: 'Core', count: 5 }],
			rowLinks: ['core-detail'],
			priorValues: [{ count: 5 }]
		});
		const { container } = await render(TableBlock, { block });
		const cell = container.querySelector('tbody td');
		expect(cell?.querySelector('a.row-link')?.textContent?.trim()).toBe('5');
		expect(cell?.querySelector('.cell-change')?.textContent).toContain('no change');
	});

	it('aligns figures under their header, including those a CSV brought in as text', async () => {
		const block = plainTable({ rows: [{ name: 'Alpha', count: '3' }, { name: 'Beta' }] });
		const { container } = await render(TableBlock, { block });
		expect(container.querySelector('th.numeric')?.textContent?.trim()).toBe('Count');
		expect(container.querySelectorAll('td.numeric')).toHaveLength(2);
	});
});
