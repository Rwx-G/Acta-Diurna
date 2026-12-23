import { json } from '@sveltejs/kit';
import type { RequestHandler } from './$types';
import { runApi } from '$lib/server/api';
import { storeAssetFromRequest } from '$lib/server/assets';
import { resolveApiAuthorScope } from '$lib/server/authors';

/** `POST /api/v1/assets`: stores an image; its id goes in an image block's `assetId`. */
export const POST: RequestHandler = ({ request, locals }) =>
	runApi(async () => {
		const scope = await resolveApiAuthorScope(locals.apiIdentity!);
		return json({ asset: await storeAssetFromRequest(request, scope) }, { status: 201 });
	});
