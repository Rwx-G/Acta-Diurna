import { describe, expect, it } from 'vitest';
import type { TableBlock } from '#lib/schema/index.ts';
import type { DataSetField } from '#lib/server/db/schema.ts';
import { applyBinding, type SlotMapping } from './bind.ts';

const FIELDS: DataSetField[] = [
	{ name: 'team', type: 'string' },
	{ name: 'open', type: 'number' }
];
const MAPPING: SlotMapping = { team: { role: 'column' }, open: { role: 'column' } };

function refill(block: TableBlock, rows: Record<string, string | number>[]): TableBlock {
	const bound = applyBinding(block, 'ds-2', FIELDS, MAPPING, rows, '2026-06-12T09:30:00.000Z');
	if (bound.type !== 'table') throw new Error('expected a table');
	return bound;
}

const authored: TableBlock = {
	type: 'table',
	id: 'open-items',
	rowKey: 'team',
	columns: [
		{ key: 'team', label: 'Team in charge' },
		{ key: 'open', label: 'Open items', showChange: true }
	],
	rows: [
		{ team: 'Core', open: 4 },
		{ team: 'Web', open: 9 }
	],
	rowLinks: ['core-detail', null]
};

describe('refilling a table', () => {
	it('keeps the labels and settings the author gave its columns', () => {
		const bound = refill(authored, [{ team: 'Core', open: 1 }]);
		expect(bound.columns).toEqual(authored.columns);
		expect(bound.rowKey).toBe('team');
	});

	it('moves a link with its row and drops it with its row', () => {
		const rows = [
			{ team: 'Web', open: 1 },
			{ team: 'Core', open: 2 }
		];
		expect(refill(authored, rows).rowLinks).toEqual([null, 'core-detail']);
		expect(refill(authored, [rows[0]]).rowLinks).toBeUndefined();
	});

	it('keeps every link when the data is unchanged, even without a column naming the rows', () => {
		const { rowLinks } = authored;
		const block = { ...authored, rowKey: undefined, rowLinks: undefined };
		const rows = [
			{ team: '', open: 4 },
			{ team: 'Web', open: 9 }
		];
		const linked = { ...refill(block, rows), rowLinks };
		expect(refill(linked, rows).rowLinks).toEqual(rowLinks);
	});

	it('forgets a row key whose column is gone, so the document stays valid', () => {
		const block = { ...authored, rowKey: 'id', columns: [{ key: 'id', label: 'Id' }] };
		expect(refill(block, [{ team: 'Core', open: 1 }])).not.toHaveProperty('rowKey');
	});
});
