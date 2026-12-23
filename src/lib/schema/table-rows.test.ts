import { describe, expect, it } from 'vitest';
import { priorTableValues, rowKeyColumn } from './index.ts';
import type { TableBlock } from './index.ts';

function table(rows: TableBlock['rows'], overrides: Partial<TableBlock> = {}): TableBlock {
	return {
		type: 'table',
		id: 'open-items',
		columns: [
			{ key: 'rank', label: 'Rank' },
			{ key: 'team', label: 'Team' },
			{ key: 'open', label: 'Open', showChange: true }
		],
		rows,
		...overrides
	};
}

describe('rowKeyColumn', () => {
	it('picks the only text column, never a numeric rank or a formatted figure', () => {
		expect(rowKeyColumn(table([{ rank: 1, team: 'Core', open: 4 }]))).toBe('team');
		expect(rowKeyColumn(table([{ rank: '45%', team: 'Core', open: 4 }]))).toBe('team');
	});

	it('leaves the choice to the author when several columns hold text', () => {
		const columns = [
			{ key: 'team', label: 'Team' },
			{ key: 'person', label: 'Person' },
			{ key: 'open', label: 'Open', showChange: true }
		];
		const current = table([{ team: 'Core', person: 'Bob', open: 5 }], { columns });
		const before = { rows: [{ team: 'Core', person: 'Alice', open: 90 }] };
		expect(rowKeyColumn(current)).toBeUndefined();
		expect(priorTableValues(current, before)).toBeUndefined();
	});

	it('does not count a column shown as badges', () => {
		const columns = [
			{ key: 'team', label: 'Team' },
			{ key: 'state', label: 'State', scaleRef: 'state' }
		];
		expect(rowKeyColumn(table([{ team: 'Core', state: 'late' }], { columns }))).toBe('team');
	});

	it('gives the author the last word', () => {
		expect(rowKeyColumn(table([{ rank: 1, team: 'Core', open: 4 }], { rowKey: 'rank' }))).toBe(
			'rank'
		);
	});

	it('finds none when no column holds only text', () => {
		expect(rowKeyColumn(table([{ rank: 1, team: null, open: 4 }]))).toBeUndefined();
	});
});

describe('priorTableValues', () => {
	const previous = table([
		{ rank: 1, team: 'Core', open: 4 },
		{ rank: 2, team: 'Web', open: 9 }
	]);

	it('follows a row that moved and leaves a new row alone', () => {
		const current = table([
			{ rank: 1, team: 'Web', open: 3 },
			{ rank: 2, team: 'Data', open: 5 },
			{ rank: 3, team: 'Core', open: 4 }
		]);
		expect(priorTableValues(current, previous)).toEqual([{ open: 9 }, null, { open: 4 }]);
	});

	it.each([
		[
			'now',
			[
				{ team: 'Core', open: 1 },
				{ team: 'Core', open: 2 }
			],
			previous.rows
		],
		[
			'before',
			[{ team: 'Core', open: 1 }],
			[
				{ team: 'Core', open: 2 },
				{ team: 'Core', open: 3 }
			]
		]
	])('never guesses when a key is repeated %s', (_when, rows, before) => {
		expect(priorTableValues(table(rows), { rows: before })).toBeUndefined();
	});

	it('skips a value that is not a number on both sides', () => {
		const current = table([
			{ team: 'Core', open: 'n/a' },
			{ team: 'Web', open: 3 }
		]);
		expect(priorTableValues(current, previous)).toEqual([null, { open: 9 }]);
	});

	it('compares figures that a CSV brought in as text, and never keys on them', () => {
		const current = table([{ rank: '1', team: 'Core', open: '1.50' }]);
		const before = table([{ rank: '1', team: 'Core', open: '2' }]);
		expect(rowKeyColumn(current)).toBe('team');
		expect(priorTableValues(current, before)).toEqual([{ open: 2 }]);
	});

	it('keeps the previous figures of a badge column out of the result', () => {
		const badges = table(previous.rows, {
			columns: [
				{ key: 'team', label: 'Team' },
				{ key: 'open', label: 'Open', showChange: true, scaleRef: 'load' }
			]
		});
		expect(priorTableValues(badges, previous)).toBeUndefined();
	});

	it('does nothing when no column shows changes', () => {
		const plain = table(previous.rows, { columns: [{ key: 'team', label: 'Team' }] });
		expect(priorTableValues(plain, previous)).toBeUndefined();
	});
});
