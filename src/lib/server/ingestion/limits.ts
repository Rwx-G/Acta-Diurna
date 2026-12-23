import { ParseError } from './errors.ts';

/**
 * The most rows a data set may hold. Matches the schema's table-row and
 * chart-point maximum, so everything that can be stored can also be bound.
 */
export const MAX_DATA_SET_ROWS = 10_000;

/** Every row materializes every column, so the product is what costs memory. */
const MAX_DATA_SET_CELLS = 1_000_000;

export function tooManyRows(): ParseError {
	return new ParseError(
		`The data set exceeds the limit of ${MAX_DATA_SET_ROWS} rows. Aggregate or split it first.`,
		'size'
	);
}

export function assertTableSize(columnCount: number, rowCount: number): void {
	if (rowCount > MAX_DATA_SET_ROWS) throw tooManyRows();
	if (columnCount * rowCount > MAX_DATA_SET_CELLS) {
		throw new ParseError(
			`The data set exceeds the limit of ${MAX_DATA_SET_CELLS} cells (rows x columns). Remove unused columns.`,
			'size'
		);
	}
}
