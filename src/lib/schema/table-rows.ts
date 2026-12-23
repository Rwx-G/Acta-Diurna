/**
 * Row identity across two versions of a table. A refill or a new issue can add, drop
 * and reorder rows, so a row is never matched by its position: it is matched by the
 * value of one column, and only when that value names a single row on both sides.
 * Anything else has no match, which the callers turn into an omission, never a guess.
 */
import type { TableBlock, TableCell } from './blocks/table.ts';

type Row = Readonly<Record<string, TableCell>>;
type TableRows = Pick<TableBlock, 'columns' | 'rows' | 'rowKey'>;

const PLAIN_NUMBER = /^[+-]?\d+(\.\d+)?$/;

/**
 * The number a cell stands for. CSV cells and cells typed in the editor are text, kept
 * as written so "1.50" is displayed as such; they still compare as numbers.
 */
export function cellNumber(cell: TableCell | undefined): number | undefined {
	if (typeof cell === 'number') return cell;
	if (typeof cell !== 'string' || !PLAIN_NUMBER.test(cell.trim())) return undefined;
	const value = Number(cell);
	return Number.isFinite(value) ? value : undefined;
}

/** A formatted figure ("45%", "1,234", "2026-12-23") has no letter, so it names nothing. */
function isWord(cell: TableCell | undefined): boolean {
	return typeof cell === 'string' && /\p{L}/u.test(cell);
}

/**
 * The column whose value identifies a row: the author's choice, otherwise the only
 * column that holds words. With several, the first could be a group the rows share
 * (a team above its members) and would pair unrelated rows, so the author decides.
 * A column shown as badges holds states, never names.
 */
export function rowKeyColumn(table: TableRows): string | undefined {
	if (table.rowKey !== undefined) return table.rowKey;
	const rows = table.rows ?? [];
	if (rows.length === 0) return undefined;
	const candidates = table.columns.filter(
		(column) => column.scaleRef === undefined && rows.every((row) => isWord(row[column.key]))
	);
	return candidates.length === 1 ? candidates[0].key : undefined;
}

function identity(row: Row, keyColumn: string): string | undefined {
	const cell = row[keyColumn];
	return cell === undefined || cell === null || cell === '' ? undefined : String(cell);
}

/** Row index by identity; an identity shared by several rows is left out. */
function indexRows(rows: readonly Row[], keyColumn: string): Map<string, number> {
	const indexes = new Map<string, number>();
	const repeated = new Set<string>();
	rows.forEach((row, index) => {
		const id = identity(row, keyColumn);
		if (id === undefined) return;
		if (indexes.has(id)) repeated.add(id);
		indexes.set(id, index);
	});
	for (const id of repeated) indexes.delete(id);
	return indexes;
}

/** For each current row, the index of the same row in `previous`, or undefined. */
export function matchRows(
	current: readonly Row[],
	previous: readonly Row[],
	keyColumn: string
): (number | undefined)[] {
	const now = indexRows(current, keyColumn);
	const before = indexRows(previous, keyColumn);
	return current.map((row, index) => {
		const id = identity(row, keyColumn);
		return id !== undefined && now.get(id) === index ? before.get(id) : undefined;
	});
}

/**
 * The previous issue's number behind each cell of the columns that show a change,
 * parallel to the current rows. Undefined when no cell is comparable. A column shown as
 * badges displays no change, so its previous figures stay out of the reader's document.
 */
export function priorTableValues(
	current: TableRows,
	previous: Pick<TableBlock, 'rows'>
): NonNullable<TableBlock['priorValues']> | undefined {
	const columns = current.columns
		.filter((column) => column.showChange && column.scaleRef === undefined)
		.map((column) => column.key);
	const keyColumn = rowKeyColumn(current);
	if (columns.length === 0 || keyColumn === undefined) return undefined;

	const rows = current.rows ?? [];
	const previousRows = previous.rows ?? [];
	let comparable = false;
	const values = matchRows(rows, previousRows, keyColumn).map((match, index) => {
		if (match === undefined) return null;
		const prior: Record<string, number> = {};
		for (const key of columns) {
			const before = cellNumber(previousRows[match][key]);
			if (before !== undefined && cellNumber(rows[index][key]) !== undefined) prior[key] = before;
		}
		if (Object.keys(prior).length === 0) return null;
		comparable = true;
		return prior;
	});
	return comparable ? values : undefined;
}
