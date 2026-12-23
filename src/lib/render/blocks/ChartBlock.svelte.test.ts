import { describe, expect, it } from 'vitest';
import { render } from 'vitest-browser-svelte';
import type { ChartBlock as ChartBlockType } from '#lib/schema/index.ts';
import ChartBlock from './ChartBlock.svelte';

function block(overrides: Partial<ChartBlockType> = {}): ChartBlockType {
	return {
		type: 'chart',
		id: 'trend',
		kind: 'line',
		series: [
			{
				name: 'Coverage',
				points: [
					{ x: 'Jan', y: 40 },
					{ x: 'Feb', y: 65 },
					{ x: 'Mar', y: 80 }
				]
			}
		],
		...overrides
	};
}

describe('ChartBlock render', () => {
	it('renders the chart as an SVG with role="img" labelled by its title (a11y alternative)', async () => {
		const { container } = await render(ChartBlock, {
			block: block({ legendLabel: 'Coverage over time' })
		});
		const svg = container.querySelector('svg.chart-svg');
		expect(svg).not.toBeNull();
		expect(svg?.getAttribute('role')).toBe('img');

		const labelledBy = svg?.getAttribute('aria-labelledby');
		expect(labelledBy).toBeTruthy();
		const title = svg?.querySelector('title');
		expect(title?.getAttribute('id')).toBe(labelledBy);
		expect(title?.textContent?.trim()).toBe('Coverage over time');
	});

	it('falls back to a "<kind> chart" accessible title when no legend label is given', async () => {
		const { container } = await render(ChartBlock, {
			block: block({ kind: 'bar', legendLabel: undefined })
		});
		expect(container.querySelector('svg.chart-svg title')?.textContent?.trim()).toBe('bar chart');
	});

	it('renders a placeholder instead of an SVG when there is no static series', async () => {
		const { container } = await render(ChartBlock, {
			block: block({
				series: undefined,
				binding: { fields: [{ name: 'month', type: 'string', slot: { role: 'x' } }] }
			})
		});
		expect(container.querySelector('svg.chart-svg')).toBeNull();
		expect(container.querySelector('.block-placeholder')).not.toBeNull();
	});

	it('renders a placeholder when every series is empty (no geometry)', async () => {
		const { container } = await render(ChartBlock, {
			block: block({ series: [{ name: 'Coverage', points: [] }] })
		});
		expect(container.querySelector('svg.chart-svg')).toBeNull();
		expect(container.querySelector('.block-placeholder')).not.toBeNull();
	});

	it('renders one legend item per series carrying the series name', async () => {
		const { container } = await render(ChartBlock, {
			block: block({
				series: [
					{ name: 'Coverage', points: [{ x: 'Jan', y: 1 }] },
					{ name: 'Backlog', points: [{ x: 'Jan', y: 2 }] }
				]
			})
		});
		const names = Array.from(container.querySelectorAll('.legend-item')).map((el) =>
			el.textContent?.trim()
		);
		expect(names).toEqual(['Coverage', 'Backlog']);
	});

	it('renders the category (x) labels as axis ticks', async () => {
		const { container } = await render(ChartBlock, { block: block() });
		const xTicks = Array.from(container.querySelectorAll('.x-tick')).map((t) =>
			t.textContent?.trim()
		);
		expect(xTicks).toEqual(['Jan', 'Feb', 'Mar']);
	});

	it('renders without an each_key_duplicate crash when y ticks format to duplicate strings', async () => {
		// A tiny y-domain rounds several `formatTickValue` outputs to the same string
		// (here every tick formats to "0.0"). Keying the tick `{#each}` by the formatted
		// value would trip Svelte's `each_key_duplicate` on hydration - a reader-facing
		// crash. Keyed by index, the chart renders and every tick is present.
		const { container } = await render(ChartBlock, {
			block: block({
				series: [
					{
						name: 'Rate',
						points: [
							{ x: 'a', y: 0.001 },
							{ x: 'b', y: 0.002 }
						]
					}
				]
			})
		});
		const svg = container.querySelector('svg.chart-svg');
		expect(svg).not.toBeNull();
		const yTicks = Array.from(container.querySelectorAll('.y-tick')).map((t) =>
			t.textContent?.trim()
		);
		// Several ticks share the formatted string yet all render (no key collision).
		expect(yTicks.length).toBeGreaterThan(1);
		expect(new Set(yTicks).size).toBeLessThan(yTicks.length);
		// The axis still draws (the value labels and grid lines are present).
		expect(container.querySelectorAll('.grid-line').length).toBe(yTicks.length);
	});

	it('escapes an HTML-looking series name and accessible title instead of rendering them (XSS rule)', async () => {
		const { container } = await render(ChartBlock, {
			block: block({
				legendLabel: '<script>alert(1)</script>',
				series: [{ name: '<b>series</b>', points: [{ x: 'Jan', y: 1 }] }]
			})
		});
		expect(container.querySelector('script')).toBeNull();
		expect(container.querySelector('.legend-item b')).toBeNull();
		expect(container.querySelector('svg.chart-svg title')?.textContent?.trim()).toBe(
			'<script>alert(1)</script>'
		);
		expect(container.textContent).toContain('<b>series</b>');
	});

	it('shows the FR16 data-as-of caption when the binding carries a timestamp (Story 6.4)', async () => {
		const { container } = await render(ChartBlock, {
			block: block({
				binding: {
					dataSetId: 'ds-1',
					dataAsOf: '2026-06-08T09:30:00.000Z',
					fields: [{ name: 'week', type: 'date' }]
				}
			})
		});
		expect(container.querySelector('.data-as-of')?.textContent?.trim()).toBe(
			'Data as of 8 Jun 2026'
		);
	});

	it('omits the data-as-of caption when the block is not data-bound (static series)', async () => {
		const { container } = await render(ChartBlock, { block: block() });
		expect(container.querySelector('.data-as-of')).toBeNull();
	});

	it('omits the data-as-of caption when the binding carries no timestamp', async () => {
		const { container } = await render(ChartBlock, {
			block: block({
				binding: { dataSetId: 'ds-1', fields: [{ name: 'week', type: 'date' }] }
			})
		});
		expect(container.querySelector('.data-as-of')).toBeNull();
	});
});
