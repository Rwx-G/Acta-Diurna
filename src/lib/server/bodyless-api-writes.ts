import type { IncomingHttpHeaders } from 'node:http';

/**
 * SvelteKit 3 answers 403 to any write that carries neither a `Content-Type` nor
 * a matching `Origin`, before a hook can run. That is the exact shape of a script
 * calling `POST /api/v1/reports/{id}/publish` or a `DELETE`: those operations have
 * no body, so a well-behaved client sends no content type.
 *
 * Declaring a neutral type on such a request lets it reach the bearer-token gate,
 * without touching `csrf.trustedOrigins`. It opens nothing to a cross-site page: a
 * browser always sends `Origin` on a write, so its requests are left alone and
 * stay subject to the framework check, and `/api/*` never reads a session cookie.
 */
export function declareBodylessApiWrite(request: {
	url?: string;
	headers: IncomingHttpHeaders;
}): void {
	const { url, headers } = request;
	if (!url?.startsWith('/api/')) return;
	if (headers.origin !== undefined || headers['content-type'] !== undefined) return;
	headers['content-type'] = 'application/octet-stream';
}
