import type { RequestHandler } from './$types';
import { runApi } from '#lib/server/api.ts';
import { storeAssetFromRequest } from '#lib/server/assets/index.ts';
import { resolveApiAuthorScope } from '#lib/server/authors/index.ts';

/** `POST /api/v1/assets`: stores an image; its id goes in an image block's `assetId`. */
export const POST: RequestHandler = ({ request, locals }) =>
	runApi(async () => {
		const scope = await resolveApiAuthorScope(locals.apiIdentity!);
		return Response.json({ asset: await storeAssetFromRequest(request, scope) }, { status: 201 });
	});
