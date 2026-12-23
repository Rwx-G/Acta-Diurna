import type { RequestHandler } from './$types';
import { getPool } from '#lib/server/db/client.ts';
import { logger } from '#lib/server/logger.ts';

export const GET: RequestHandler = async () => {
	try {
		await getPool().query('SELECT 1');
		return Response.json({ status: 'ok', db: 'ok' });
	} catch (error) {
		logger.error({ err: error }, 'healthz database check failed');
		return Response.json({ status: 'error', db: 'error' }, { status: 503 });
	}
};
