import type { RequestHandler } from './$types';
import { runApi } from '#lib/server/api.ts';
import { storeAssetFromRequest } from '#lib/server/assets/index.ts';
import { resolveAuthorScope } from '#lib/server/authors/index.ts';

/** Image upload from the editor, in the author cookie realm. */
export const POST: RequestHandler = ({ request, locals }) =>
	runApi(async () => {
		const scope = await resolveAuthorScope(locals.authorSession?.authorId);
		return Response.json({ asset: await storeAssetFromRequest(request, scope) }, { status: 201 });
	});
