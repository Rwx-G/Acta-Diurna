import { json } from '@sveltejs/kit';
import type { RequestHandler } from './$types';
import { runApi } from '$lib/server/api';
import { storeAssetFromRequest } from '$lib/server/assets';
import { resolveAuthorScope } from '$lib/server/authors';

/** Image upload from the editor, in the author cookie realm. */
export const POST: RequestHandler = ({ request, locals }) =>
	runApi(async () => {
		const scope = await resolveAuthorScope(locals.authorSession?.authorId);
		return json({ asset: await storeAssetFromRequest(request, scope) }, { status: 201 });
	});
