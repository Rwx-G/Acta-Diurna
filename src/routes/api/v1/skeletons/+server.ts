import type { RequestHandler } from './$types';
import { runApi } from '#lib/server/api.ts';
import { resolveApiAuthorScope } from '#lib/server/authors/index.ts';
import { listSkeletons } from '#lib/server/skeletons/skeletons.ts';

/** `GET /api/v1/skeletons` - the token owner's skeleton library, without the documents. */
export const GET: RequestHandler = ({ locals }) =>
	runApi(async () =>
		Response.json({ items: await listSkeletons(await resolveApiAuthorScope(locals.apiIdentity!)) })
	);
