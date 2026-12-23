import type { RequestHandler } from './$types';
import { approveOutline } from '#lib/server/ai/generate.ts';
import { runApi } from '#lib/server/api.ts';
import { readJsonObject } from '../../body';

/**
 * `POST /api/v1/reports/generate/approve` - returns the hash of an outline the caller
 * edited, so `/generate/fill` accepts it. Makes no model call, so it does not count
 * against the generation budget.
 */
export const POST: RequestHandler = ({ request }) =>
	runApi(async () => Response.json(approveOutline((await readJsonObject(request))['outline'])));
