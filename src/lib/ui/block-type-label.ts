import type { BlockType } from '#lib/schema/index.ts';

const BLOCK_TYPE_LABEL = {
	text: 'Text',
	table: 'Table',
	chart: 'Chart',
	kpi: 'KPI',
	image: 'Image',
	'comparison-matrix': 'Matrix',
	'field-grid': 'Field grid',
	legend: 'Legend',
	'set-membership': 'Set membership',
	'chip-cluster': 'Chips',
	callout: 'Callout',
	code: 'Code',
	'card-grid': 'Card grid',
	list: 'List',
	timeline: 'Timeline'
} satisfies Record<BlockType, string>;

/** The name a workspace page gives a block type; a type from a later version keeps its key. */
export function blockTypeLabel(type: string): string {
	return (BLOCK_TYPE_LABEL as Record<string, string>)[type] ?? type;
}
