/**
 * Splits delimited text (CSV, or the tab-separated text a spreadsheet copies) into
 * records of string fields. A field is quoted iff it opens with `"`; inside a quoted
 * field a doubled `""` is a literal quote and delimiters and newlines are data.
 * Returns null when an opening quote is never closed.
 */
export function tokenizeDelimited(text: string, delimiter: ',' | ';' | '\t'): string[][] | null {
	// Strip a single leading UTF-8 BOM (U+FEFF). TextDecoder('utf-8', { fatal:
	// true }) does NOT strip it, so a Windows/Excel UTF-8 export would otherwise
	// glue the BOM onto the first header name (e.g. "item" becomes the BOM plus
	// "item") and break binding resolution silently.
	if (text.charCodeAt(0) === 0xfeff) text = text.slice(1);

	const records: string[][] = [];
	let record: string[] = [];
	let field = '';
	let inQuotes = false;
	let fieldStarted = false;
	let sawAnyChar = false;

	const pushField = (): void => {
		record.push(field);
		field = '';
		fieldStarted = false;
	};
	const pushRecord = (): void => {
		pushField();
		records.push(record);
		record = [];
	};

	for (let i = 0; i < text.length; i++) {
		const char = text[i];
		sawAnyChar = true;

		if (inQuotes) {
			if (char === '"') {
				if (text[i + 1] === '"') {
					field += '"';
					i++;
				} else {
					inQuotes = false;
				}
			} else {
				field += char;
			}
			continue;
		}

		if (char === '"' && !fieldStarted) {
			inQuotes = true;
			fieldStarted = true;
			continue;
		}
		if (char === delimiter) {
			pushField();
			continue;
		}
		if (char === '\r') {
			if (text[i + 1] === '\n') i++;
			pushRecord();
			continue;
		}
		if (char === '\n') {
			pushRecord();
			continue;
		}
		field += char;
		fieldStarted = true;
	}

	if (inQuotes) return null;
	// Flush the final record unless the file ended exactly on a line break (no
	// trailing empty record) or is entirely empty.
	if (sawAnyChar && (field.length > 0 || record.length > 0)) {
		pushRecord();
	}
	return records;
}
