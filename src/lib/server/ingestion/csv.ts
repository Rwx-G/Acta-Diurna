/**
 * RFC 4180 CSV parser (hand-written: "three lines beats a premature
 * dependency", and Excel-parser packages are parked - see backlog "Excel
 * parser dependency choice"). Handles quoted fields, embedded commas and
 * newlines, escaped double-quotes (`""`), and CRLF or LF line endings. The
 * first record is the header row; remaining records become objects keyed by
 * the header names. Returns `{ columns, rows }` for the inspector and resolver.
 */
import { tokenizeDelimited } from '../../delimited.ts';
import { ParseError } from './errors.ts';

export interface CsvTable {
	/** Header names, in file order. */
	columns: string[];
	/** One record per data row, keyed by header name. */
	rows: Record<string, string>[];
}

/** Parses CSV text into a header + keyed rows table. */
export function parseCsv(text: string): CsvTable {
	const records = tokenizeDelimited(text, ',');
	if (records === null) {
		throw new ParseError('Malformed CSV: an opening quote is never closed.', 'format');
	}
	if (records.length === 0) {
		throw new ParseError('Empty CSV: no header row found.', 'format');
	}
	const columns = records[0];
	if (columns.some((name) => name.trim().length === 0)) {
		throw new ParseError('Malformed CSV: a header column name is empty.', 'format');
	}
	const seen = new Set<string>();
	for (const name of columns) {
		if (seen.has(name)) {
			throw new ParseError(`Malformed CSV: duplicate header column "${name}".`, 'format');
		}
		seen.add(name);
	}

	const rows: Record<string, string>[] = [];
	for (let r = 1; r < records.length; r++) {
		const cells = records[r];
		const row: Record<string, string> = {};
		for (let c = 0; c < columns.length; c++) {
			row[columns[c]] = cells[c] ?? '';
		}
		rows.push(row);
	}
	return { columns, rows };
}
