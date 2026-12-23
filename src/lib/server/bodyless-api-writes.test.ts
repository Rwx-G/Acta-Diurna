import { describe, expect, it } from 'vitest';
import { declareBodylessApiWrite } from './bodyless-api-writes';

function contentTypeAfter(url: string, headers: Record<string, string> = {}): string | undefined {
	const request = { url, headers: { ...headers } as Record<string, string> };
	declareBodylessApiWrite(request);
	return request.headers['content-type'];
}

describe('declareBodylessApiWrite', () => {
	it('declares a neutral type on an API request sent without one', () => {
		expect(contentTypeAfter('/api/v1/reports/abc/publish')).toBe('application/octet-stream');
	});

	it('keeps the type the client declared', () => {
		expect(contentTypeAfter('/api/v1/data-sets', { 'content-type': 'text/csv' })).toBe('text/csv');
	});

	it.each(['https://evil.example.com', 'null'])(
		'leaves a browser request (Origin: %s) to the framework CSRF check',
		(origin) => {
			expect(contentTypeAfter('/api/v1/reports/abc/publish', { origin })).toBeUndefined();
		}
	);

	it.each(['/reports/abc/edit?/save', '/login', '/apiary', '//api/v1/reports'])(
		'never touches %s, outside the API',
		(url) => {
			expect(contentTypeAfter(url)).toBeUndefined();
		}
	);
});
