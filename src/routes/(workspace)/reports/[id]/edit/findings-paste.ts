import { tokenizeDelimited } from '#lib/delimited.ts';
import {
	findingSchema,
	MAX_FINDINGS,
	type Finding,
	type SourceState,
	type TreatmentStatus
} from '#lib/schema/index.ts';

/** The labels the matrix editor shows, and the ones a pasted grid is read with. */
export const SOURCE_STATES: { value: SourceState; label: string }[] = [
	{ value: 'found', label: 'Found' },
	{ value: 'missing', label: 'Missed' },
	{ value: 'none', label: 'Not covered' }
];

// Lifecycle order: a finding moves decision-required -> action -> in-progress -> done,
// with deferred as the parked side state.
export const TREATMENT_STATUSES: { value: TreatmentStatus; label: string }[] = [
	{ value: 'decision-required', label: 'Decision required' },
	{ value: 'action', label: 'Action' },
	{ value: 'in-progress', label: 'In progress' },
	{ value: 'deferred', label: 'Deferred' },
	{ value: 'done', label: 'Done' }
];

interface Entry {
	key: string;
	label: string;
}

const FIXED_COLUMNS = ['Category', 'Label', 'Severity', 'Tag', 'Before', 'After', 'Status'];
const REQUIRED_COLUMNS = ['Category', 'Label', 'Severity'];

/** The header row a pasted grid can use, in the order the editor suggests it. */
export function findingColumns(sources: readonly Entry[]): string[] {
	return [
		...FIXED_COLUMNS.slice(0, 4),
		...sources.map((source) => source.label),
		...FIXED_COLUMNS.slice(4)
	];
}

const normalize = (text: string): string => text.trim().toLowerCase();

function matchEntry<T extends { label: string }>(
	entries: readonly T[],
	text: string,
	keyOf: (entry: T) => string
): T | undefined {
	const wanted = normalize(text);
	return entries.find((entry) => normalize(entry.label) === wanted || keyOf(entry) === wanted);
}

export interface PastedFindings {
	findings: Finding[];
	errors: string[];
}

/**
 * Reads a grid copied from a spreadsheet (tab-separated) or a CSV into findings. The
 * first row names the columns, in any order; severity, status and source cells accept
 * the label or the key. A source cell is a state, optionally followed by a note
 * ("Found: in the March scan"). Every problem is reported with its row, so the author
 * can fix the grid and paste again; nothing is guessed.
 */
export function parsePastedFindings(
	text: string,
	severities: readonly Entry[],
	sources: readonly Entry[]
): PastedFindings {
	const firstLine = text.split(/\r?\n/, 1)[0];
	const delimiter = firstLine.includes('\t') ? '\t' : firstLine.includes(';') ? ';' : ',';
	const records = tokenizeDelimited(text, delimiter);
	if (records === null) return { findings: [], errors: ['An opening quote is never closed.'] };

	const rows = records.filter((record) => record.some((cell) => cell.trim() !== ''));
	const header = rows.shift() ?? [];
	if (rows.length === 0) {
		return { findings: [], errors: ['Paste a header row and at least one finding.'] };
	}
	if (rows.length > MAX_FINDINGS) {
		return { findings: [], errors: [`Too many findings: ${MAX_FINDINGS} maximum.`] };
	}

	const errors: string[] = [];
	const columnOf = new Map<string, number>();
	const sourceColumns: { source: Entry; index: number }[] = [];
	header.forEach((name, index) => {
		const fixed = FIXED_COLUMNS.find((column) => normalize(column) === normalize(name));
		const source = matchEntry(sources, name, (entry) => entry.key);
		if (fixed) columnOf.set(fixed, index);
		else if (source) sourceColumns.push({ source, index });
		else if (name.trim() !== '') errors.push(`Unknown column "${name.trim()}".`);
	});
	for (const column of REQUIRED_COLUMNS) {
		if (!columnOf.has(column)) errors.push(`Missing column "${column}".`);
	}
	if (errors.length > 0) return { findings: [], errors };

	const findings = rows.map((record, rowIndex): Finding => {
		const cell = (column: string): string => (record[columnOf.get(column) ?? -1] ?? '').trim();
		const fail = (message: string): void => void errors.push(`Row ${rowIndex + 1}: ${message}`);

		const severity = matchEntry(severities, cell('Severity'), (entry) => entry.key);
		if (!severity) fail(`unknown severity "${cell('Severity')}".`);

		const statusText = cell('Status');
		const status = matchEntry(TREATMENT_STATUSES, statusText, (entry) => entry.value);
		if (!status && statusText !== '') fail(`unknown status "${statusText}".`);

		const cells: Finding['sources'] = {};
		for (const { source, index } of sourceColumns) {
			const raw = (record[index] ?? '').trim();
			if (raw === '') continue;
			const separator = raw.indexOf(':');
			const stateText = separator === -1 ? raw : raw.slice(0, separator);
			const note = separator === -1 ? '' : raw.slice(separator + 1).trim();
			const state = matchEntry(SOURCE_STATES, stateText, (entry) => entry.value);
			if (!state) fail(`unknown state "${stateText.trim()}" for ${source.label}.`);
			else if (state.value !== 'none') {
				cells[source.key] = { state: state.value, ...(note && { text: note }) };
			}
		}

		const finding: Finding = {
			category: cell('Category'),
			label: cell('Label'),
			severity: severity?.key ?? '',
			sources: cells,
			treatment: {
				before: cell('Before'),
				after: cell('After'),
				status: status?.value ?? 'action'
			},
			...(cell('Tag') && { tag: cell('Tag') })
		};
		if (finding.category === '') fail('the category is empty.');
		if (finding.label === '') fail('the label is empty.');
		if (severity && finding.category && finding.label) {
			for (const issue of findingSchema.safeParse(finding).error?.issues ?? []) fail(issue.message);
		}
		return finding;
	});
	return errors.length > 0 ? { findings: [], errors } : { findings, errors };
}
