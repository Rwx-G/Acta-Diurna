import { describe, expect, it } from 'vitest';
import { bindingSchema } from './shared';

function accepts(dataAsOf: string): boolean {
	return bindingSchema.safeParse({ dataAsOf, fields: [{ name: 'value', type: 'number' }] }).success;
}

describe('bindingSchema dataAsOf', () => {
	it.each([
		'2026-01-02T12:30Z',
		'2026-01-02T12:30+02:00',
		'2026-01-02T12:30:10Z',
		'2026-01-02T12:30:10.123+02:00'
	])('accepts %s', (value) => {
		expect(accepts(value)).toBe(true);
	});

	it.each(['2026-01-02', '2026-01-02T12:30', '2026-02-30T12:30Z', 'yesterday'])(
		'rejects %s',
		(value) => {
			expect(accepts(value)).toBe(false);
		}
	);
});
