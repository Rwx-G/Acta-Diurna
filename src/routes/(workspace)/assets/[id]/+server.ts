import type { RequestHandler } from './$types';
import { runApi } from '#lib/server/api.ts';
import { assetResponse, getAsset } from '#lib/server/assets/index.ts';
import { resolveAuthorScope } from '#lib/server/authors/index.ts';

/** An author's own image, for the editor preview and the author views. */
export const GET: RequestHandler = ({ params, request, locals }) =>
	runApi(async () => {
		const scope = await resolveAuthorScope(locals.authorSession?.authorId);
		return assetResponse(await getAsset(params.id, scope), request);
	});
