import { beforeEach, describe, expect, it, vi } from 'vitest';
import { BRICKS } from '#lib/bricks/index.ts';
import { BINDABLE_BLOCK_TYPES, validateDocument, type DocumentV1 } from '#lib/schema/index.ts';
import { getReport, type Report } from '#lib/server/documents/reports.ts';
import type { DataSetField } from '#lib/server/db/schema.ts';
import { applyBinding } from '#lib/server/ingestion/bind.ts';
import { saveReportAsSkeleton } from './skeletons.ts';

vi.mock('#lib/server/documents/reports.ts', () => ({
	getReport: vi.fn(),
	createReportWithDocument: vi.fn(),
	documentTooLarge: vi.fn()
}));
vi.mock('#lib/server/mode.ts', () => ({
	operatingMode: () => 'single',
	isMultiAuthor: () => false
}));
vi.mock('#lib/server/db/client.ts', () => ({
	getDb: () => ({ insert: () => ({ values: () => Promise.resolve() }) })
}));

const SCOPE = { authorId: '01970000-0000-7000-8000-0000000000aa' };
const DATA_SET_ID = '01970000-0000-7000-8000-0000000000d1';
const FIELDS: DataSetField[] = [
	{ name: 'team', type: 'string' },
	{ name: 'open', type: 'number' }
];

function document(input: unknown): DocumentV1 {
	const result = validateDocument(input);
	if (!result.ok) throw new Error(JSON.stringify(result.errors));
	return result.document;
}

beforeEach(() => {
	vi.clearAllMocks();
});

describe('saveReportAsSkeleton', () => {
	it('drops the resolved data and keeps the mapping, wording and unbound blocks', async () => {
		const bound = applyBinding(
			{ type: 'table', id: 'open-items', columns: [{ key: 'team', label: 'Team' }] } as never,
			DATA_SET_ID,
			FIELDS,
			{ team: { role: 'column', key: 'team' }, open: { role: 'column', key: 'open' } },
			[{ team: 'Core', open: 4 }],
			'2026-06-12T09:30:00.000Z'
		);
		const handWritten = { type: 'kpi', id: 'kept', items: [{ label: 'Target', value: 5 }] };
		vi.mocked(getReport).mockResolvedValue({
			document: document({
				version: 1,
				title: 'Weekly Ops',
				sections: [
					{
						id: 's',
						title: 'Items',
						blocks: [{ ...bound, priorValues: [{ open: 777 }] }, handWritten]
					}
				]
			})
		} as Report);

		const skeleton = await saveReportAsSkeleton('report-1', SCOPE);

		expect(skeleton.name).toBe('Weekly Ops');
		const [table, kpi] = skeleton.document.sections[0].blocks;
		expect(JSON.stringify(table)).not.toContain('Core');
		expect(JSON.stringify(table)).not.toContain('777');
		expect(table).not.toHaveProperty('rows');
		if (table.type !== 'table') throw new Error('expected the table');
		expect(table.binding).not.toHaveProperty('dataSetId');
		expect(table.binding?.fields.map((field) => field.slot?.role)).toEqual(['column', 'column']);
		expect(kpi).toEqual(handWritten);
	});
});

describe('bricks with a binding', () => {
	const bindable = BRICKS.flatMap((brick) => brick.factory().blocks).flatMap((block) =>
		'binding' in block && block.binding ? [{ type: block.type, binding: block.binding }] : []
	);

	it('exist for every bindable block type', () => {
		expect(new Set(bindable.map((block) => block.type))).toEqual(new Set(BINDABLE_BLOCK_TYPES));
	});

	it.each(bindable.map((block) => [block.type, block] as const))(
		'map every field of the %s brick, so a refill by name works at once',
		(_type, block) => {
			expect(block.binding.fields.every((field) => field.slot !== undefined)).toBe(true);
		}
	);
});
