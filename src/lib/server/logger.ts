import { DrizzleQueryError } from 'drizzle-orm';
import { pino, stdSerializers, type Logger } from 'pino';

const SECRET_KEY_NAMES = [
	'password',
	'secret',
	'token',
	'authorization',
	'cookie',
	'sessionSecret',
	'session_secret',
	'apiKey',
	'api_key',
	'smtpPassword',
	'smtp_password',
	'SMTP_PASSWORD',
	'llmApiKey',
	'llm_api_key',
	'LLM_API_KEY'
];

/** A share token grants access by itself, so a reader path is logged without it. */
export function loggablePath(pathname: string): string {
	return pathname.replace(/^\/r\/[^/]+/, '/r/[redacted]');
}

/**
 * Drizzle puts the query parameters (whole documents, emails) in the message, the
 * stack and a `params` property of its errors. The database's own error, kept as the
 * cause, says what went wrong without them.
 */
export function serializeError(error: unknown): unknown {
	if (error instanceof DrizzleQueryError) {
		return { type: error.name, query: error.query, cause: serializeError(error.cause) };
	}
	return error instanceof Error ? stdSerializers.err(error) : error;
}

// The logger reads LOG_LEVEL directly (not through serverEnv) so it is usable
// to report an invalid environment before validation succeeds; the init hook
// re-applies the validated level afterwards.
export const logger: Logger = pino({
	serializers: { err: serializeError },
	level: process.env.LOG_LEVEL || 'info',
	redact: {
		paths: SECRET_KEY_NAMES.flatMap((key) => [key, `*.${key}`, `*.*.${key}`]),
		censor: '[redacted]'
	}
});
