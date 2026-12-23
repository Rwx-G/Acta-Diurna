import { describe, expect, it } from 'vitest';
import {
	diffSnapshots,
	validateDocument,
	type DocumentV1,
	type TableBlock
} from '#lib/schema/index.ts';
import { bakeTableChanges } from './bake-delta.ts';

function issue(open: number, overrides: Partial<TableBlock> = {}): DocumentV1 {
	const result = validateDocument({
		version: 1,
		title: 'Weekly Ops',
		sections: [
			{
				id: 's',
				title: 'Items',
				blocks: [
					{
						type: 'table',
						id: 'open-items',
						columns: [
							{ key: 'team', label: 'Team' },
							{ key: 'open', label: 'Open', showChange: true }
						],
						rows: [{ team: 'Core', open }],
						...overrides
					}
				]
			}
		]
	});
	if (!result.ok) throw new Error(JSON.stringify(result.errors));
	return result.document;
}

const priorValues = (document: DocumentV1) =>
	(document.sections[0].blocks[0] as TableBlock).priorValues;

describe('bakeTableChanges', () => {
	it('stamps the previous number on the table with the same id', () => {
		const baked = bakeTableChanges(issue(3), issue(9));
		expect(priorValues(baked)).toEqual([{ open: 9 }]);
		expect(validateDocument(baked).ok).toBe(true);
	});

	it('discards values sent by a client, with or without a previous issue', () => {
		const forged = issue(3, { priorValues: [{ open: 1000 }] });
		expect(priorValues(bakeTableChanges(forged, null))).toBeUndefined();
		expect(priorValues(bakeTableChanges(forged, issue(9, { id: 'other' })))).toBeUndefined();
	});

	it('does not make an unchanged table read as changed', () => {
		const first = issue(3);
		const second = bakeTableChanges(issue(3), first);
		const diff = diffSnapshots(second, first);
		if (diff.kind !== 'diff') throw new Error('expected a diff');
		expect(diff.sections[0].blocks[0]).toMatchObject({ dataChanged: false, contentChanged: false });
	});
});

describe('row key validation', () => {
	it('refuses a row key that names no column', () => {
		expect(() => issue(3, { rowKey: 'missing' })).toThrow('Unknown row key column');
	});
});
