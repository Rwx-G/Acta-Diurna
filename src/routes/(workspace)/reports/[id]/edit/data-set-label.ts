import { formatUtcDateTime } from '#lib/format.ts';

/** A recurring export keeps its file name from one week to the next: only the date tells them apart. */
export function dataSetLabel(dataSet: { filename: string; injectedAt: Date }): string {
	return `${dataSet.filename} - ${formatUtcDateTime(dataSet.injectedAt)}`;
}
