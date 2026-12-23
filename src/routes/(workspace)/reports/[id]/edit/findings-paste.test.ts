import { describe, expect, it } from 'vitest';
import { findingColumns, parsePastedFindings } from './findings-paste.ts';

const SEVERITIES = [
	{ key: 'high', label: 'High' },
	{ key: 'low', label: 'Low' }
];
const SOURCES = [
	{ key: 'siem', label: 'SIEM' },
	{ key: 'edr', label: 'EDR' }
];

const parse = (text: string) => parsePastedFindings(text, SEVERITIES, SOURCES);

describe('parsePastedFindings', () => {
	it('reads a spreadsheet grid, columns in any order, labels or keys', () => {
		const { findings, errors } = parse(
			[
				'Label\tCategory\tSeverity\tEDR\tSIEM\tBefore\tAfter\tStatus\tTag',
				'Weak policy\tAccess\tHIGH\tFound: March scan\tMissed\tOpen\tClosed\tIn progress\tA1',
				'Open port\tNetwork\tlow\t\tNot covered\t\t\t\t'
			].join('\n')
		);
		expect(errors).toEqual([]);
		expect(findings).toEqual([
			{
				category: 'Access',
				label: 'Weak policy',
				severity: 'high',
				sources: { edr: { state: 'found', text: 'March scan' }, siem: { state: 'missing' } },
				treatment: { before: 'Open', after: 'Closed', status: 'in-progress' },
				tag: 'A1'
			},
			{
				category: 'Network',
				label: 'Open port',
				severity: 'low',
				sources: {},
				treatment: { before: '', after: '', status: 'action' }
			}
		]);
	});

	it.each([
		['comma', ','],
		['semicolon', ';']
	])('reads a %s-separated grid with quoted cells', (_name, separator) => {
		const text = [
			['Category', 'Label', 'Severity'].join(separator),
			['Access', `"Weak${separator} ""old"" policy\nsecond line"`, 'High'].join(separator)
		].join('\n');
		expect(parse(text).findings[0].label).toBe(`Weak${separator} "old" policy\nsecond line`);
	});

	it('names every problem with its row and adds nothing', () => {
		const { findings, errors } = parse(
			'Category\tLabel\tSeverity\tSIEM\tStatus\n\tNo category\tHigh\t\t\nAccess\tX\tUrgent\tMaybe\tLater'
		);
		expect(findings).toEqual([]);
		expect(errors).toEqual([
			'Row 1: the category is empty.',
			'Row 2: unknown severity "Urgent".',
			'Row 2: unknown status "Later".',
			'Row 2: unknown state "Maybe" for SIEM.'
		]);
	});

	it('refuses unknown and missing columns', () => {
		expect(parse('Category\tLabel\tOwner\nA\tB\tC').errors).toEqual([
			'Unknown column "Owner".',
			'Missing column "Severity".'
		]);
	});

	it.each([
		['nothing under the header', 'Category\tLabel\tSeverity', 'at least one finding'],
		['an unclosed quote', 'Category\tLabel\tSeverity\nA\t"B\tHigh', 'never closed'],
		[
			'more rows than a block holds',
			`Category\tLabel\tSeverity\n${'A\tB\tHigh\n'.repeat(501)}`,
			'500 maximum'
		],
		['an over-long label', `Category\tLabel\tSeverity\nA\t${'x'.repeat(301)}\tHigh`, 'too long']
	])('refuses %s', (_name, text, message) => {
		const { findings, errors } = parse(text);
		expect(findings).toEqual([]);
		expect(errors.join(' ')).toContain(message);
	});

	it('suggests the document sources in the header', () => {
		expect(findingColumns(SOURCES)).toEqual([
			'Category',
			'Label',
			'Severity',
			'Tag',
			'SIEM',
			'EDR',
			'Before',
			'After',
			'Status'
		]);
	});
});
