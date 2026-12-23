import type { RequestHandler } from './$types';
import { assetResponse, getPublishedAsset } from '$lib/server/assets';
import { serveNeutralClosed } from '$lib/server/reader';
import { mayReadShare } from '$lib/server/reader/access';
import { getShareByToken } from '$lib/server/sharing';

/**
 * An image of a shared report. Every refusal is the same 404 (closed share,
 * unverified reader, image not in the published snapshot), so it reveals nothing.
 */
export const GET: RequestHandler = async ({ params, request, cookies, setHeaders }) => {
	const share = await getShareByToken(params.token);
	if (!share || share.status !== 'active' || !(await mayReadShare(share, cookies))) {
		serveNeutralClosed(setHeaders);
	}
	const asset = await getPublishedAsset(params.id, share.reportId);
	if (!asset) serveNeutralClosed(setHeaders);
	return assetResponse(asset, request);
};
