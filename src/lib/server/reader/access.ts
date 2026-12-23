import type { Cookies } from '@sveltejs/kit';
import { readReaderCookie } from '#lib/server/auth/cookies.ts';
import { validateReaderSession } from '#lib/server/auth/sessions.ts';
import { isMultiAuthor } from '#lib/server/mode.ts';
import { servesConsultation, type ResolvedShare } from '#lib/server/sharing/index.ts';

/**
 * Whether this request may read the content behind an ACTIVE share: a
 * consultation share grants it directly (single mode), otherwise the reader needs
 * a live session bound to this very share (multi mode). The report page and its
 * images both decide through here, so the two can never disagree.
 */
export async function mayReadShare(share: ResolvedShare, cookies: Cookies): Promise<boolean> {
	if (servesConsultation(share)) return true;
	if (!isMultiAuthor()) return false;
	const token = readReaderCookie(cookies);
	return token !== null && (await validateReaderSession(token, share.id)) !== null;
}
