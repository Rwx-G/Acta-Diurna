import { DrizzleQueryError } from 'drizzle-orm';
import { describe, expect, it } from 'vitest';
import { loggablePath, serializeError } from './logger';

describe('loggablePath', () => {
	it.each([
		['/r/abc123', '/r/[redacted]'],
		['/r/abc123/verify', '/r/[redacted]/verify'],
		['/reports/abc123/edit', '/reports/abc123/edit'],
		['/r', '/r']
	])('logs %s as %s', (path, logged) => {
		expect(loggablePath(path)).toBe(logged);
	});
});

describe('serializeError', () => {
	it('keeps the database cause of a failed query but none of its parameters', () => {
		const cause = Object.assign(new Error('duplicate key'), { code: '23505' });
		const error = new DrizzleQueryError('insert into "reports"', ['private content'], cause);

		const logged = JSON.stringify(serializeError(error));

		expect(logged).not.toContain('private content');
		expect(logged).toContain('23505');
		expect(logged).toContain('insert into');
	});

	it('serializes any other error with its message and stack', () => {
		expect(serializeError(new TypeError('boom'))).toMatchObject({
			type: 'TypeError',
			message: 'boom'
		});
	});
});
