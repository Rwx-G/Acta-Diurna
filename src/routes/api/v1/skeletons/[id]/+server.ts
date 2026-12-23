import type { RequestHandler } from './$types';
import { runApi } from '#lib/server/api.ts';
import { resolveApiAuthorScope } from '#lib/server/authors/index.ts';
import { getSkeleton } from '#lib/server/skeletons/skeletons.ts';

/** `GET /api/v1/skeletons/:id` - one skeleton with its document; 404 for an unknown or foreign id. */
export const GET: RequestHandler = ({ params, locals }) =>
	runApi(async () =>
		Response.json(await getSkeleton(params.id, await resolveApiAuthorScope(locals.apiIdentity!)))
	);
