import { describe, expect, it } from 'vitest';
import { render } from 'vitest-browser-svelte';
import type { KpiBlock as KpiBlockType, KpiItem } from '#lib/schema/index.ts';
import KpiBlock from './KpiBlock.svelte';

function block(overrides: Partial<KpiBlockType> = {}): KpiBlockType {
	return {
		type: 'kpi',
		id: 'metrics',
		items: [{ label: 'Coverage', value: 92, unit: '%' }],
		...overrides
	};
}

describe('KpiBlock render', () => {
	it('renders a quiet placeholder when there are no static items', async () => {
		const { container } = await render(KpiBlock, { block: block({ items: undefined }) });
		expect(container.querySelector('.kpi-row')).toBeNull();
		expect(container.querySelector('.block-placeholder')).not.toBeNull();
	});

	it('renders one KPI cell per item with its label, value and unit', async () => {
		const { container } = await render(KpiBlock, {
			block: block({
				items: [
					{ label: 'Coverage', value: 92, unit: '%' },
					{ label: 'Findings', value: 7 }
				]
			})
		});
		expect(container.querySelectorAll('.kpi').length).toBe(2);

		const first = container.querySelector('.kpi') as HTMLElement;
		expect(first.querySelector('dt')?.textContent?.trim()).toBe('Coverage');
		expect(first.querySelector('.value')?.textContent?.trim()).toBe('92');
		expect(first.querySelector('.unit')?.textContent?.trim()).toBe('%');
	});

	it('renders no unit element when the item has no unit', async () => {
		const { container } = await render(KpiBlock, {
			block: block({ items: [{ label: 'Findings', value: 7 }] })
		});
		expect(container.querySelector('.unit')).toBeNull();
	});

	it('renders a string KPI value verbatim', async () => {
		const { container } = await render(KpiBlock, {
			block: block({ items: [{ label: 'Status', value: 'On track' }] })
		});
		expect(container.querySelector('.value')?.textContent?.trim()).toBe('On track');
	});

	it.each([
		['up', '▲', 'trending up'],
		['down', '▼', 'trending down'],
		['flat', '▬', 'unchanged']
	] as const)(
		'renders the %s trend glyph (decorative) alongside its visually-hidden accessible text',
		async (trend, glyph, label) => {
			const item: KpiItem = { label: 'Coverage', value: 92, unit: '%', trend };
			const { container } = await render(KpiBlock, { block: block({ items: [item] }) });

			const trendEl = container.querySelector('.trend') as HTMLElement | null;
			expect(trendEl).not.toBeNull();

			const glyphEl = trendEl?.querySelector('[aria-hidden="true"]');
			expect(glyphEl?.textContent?.trim()).toBe(glyph);

			// Colour and glyph are never the sole signal: a screen-reader label carries
			// the trend direction in words.
			expect(trendEl?.querySelector('.sr-only')?.textContent?.trim()).toBe(label);
		}
	);

	it('renders no trend element when the item has no trend', async () => {
		const { container } = await render(KpiBlock, {
			block: block({ items: [{ label: 'Coverage', value: 92 }] })
		});
		expect(container.querySelector('.trend')).toBeNull();
	});

	it('escapes an HTML-looking label and value instead of rendering them (XSS rule)', async () => {
		const { container } = await render(KpiBlock, {
			block: block({
				items: [{ label: '<script>alert(1)</script>', value: '<b>x</b>' }]
			})
		});
		expect(container.querySelector('script')).toBeNull();
		expect(container.querySelector('.value b')).toBeNull();
		expect(container.textContent).toContain('<script>alert(1)</script>');
		expect(container.textContent).toContain('<b>x</b>');
	});

	it('shows the FR16 data-as-of caption when the binding carries a timestamp (Story 6.4)', async () => {
		const { container } = await render(KpiBlock, {
			block: block({
				binding: {
					dataSetId: 'ds-1',
					dataAsOf: '2026-06-08T09:30:00.000Z',
					fields: [{ name: 'incidents', type: 'number' }]
				}
			})
		});
		expect(container.querySelector('.data-as-of')?.textContent?.trim()).toBe(
			'Data as of 8 Jun 2026'
		);
	});

	it('omits the data-as-of caption when the block is not data-bound (static items)', async () => {
		const { container } = await render(KpiBlock, { block: block() });
		expect(container.querySelector('.data-as-of')).toBeNull();
	});

	it('omits the data-as-of caption when the binding carries no timestamp', async () => {
		const { container } = await render(KpiBlock, {
			block: block({
				binding: { dataSetId: 'ds-1', fields: [{ name: 'incidents', type: 'number' }] }
			})
		});
		expect(container.querySelector('.data-as-of')).toBeNull();
	});

	it('renders the Story 9.4 baked numeric delta indicator when the binding carries one', async () => {
		const { container } = await render(KpiBlock, {
			block: block({
				binding: {
					dataSetId: 'ds-1',
					delta: { direction: 'up', priorValue: 100, absolute: 8, relative: 0.08 },
					fields: [{ name: 'revenue', type: 'number' }]
				}
			})
		});
		const indicator = container.querySelector('.kpi-delta.kpi-delta-up') as HTMLElement | null;
		expect(indicator).not.toBeNull();
		expect(indicator?.querySelector('.figure')?.textContent?.trim()).toBe('+8 (+8%)');
		expect(indicator?.querySelector('.sr-only')?.textContent?.trim()).toBe('up');
	});

	it('omits the delta indicator when the binding carries no baked delta', async () => {
		const { container } = await render(KpiBlock, {
			block: block({
				binding: { dataSetId: 'ds-1', fields: [{ name: 'revenue', type: 'number' }] }
			})
		});
		expect(container.querySelector('.kpi-delta')).toBeNull();
	});

	it('omits the delta indicator when the block is not data-bound (static items)', async () => {
		const { container } = await render(KpiBlock, { block: block() });
		expect(container.querySelector('.kpi-delta')).toBeNull();
	});
});
