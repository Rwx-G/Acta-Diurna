import type { Cookies } from '@sveltejs/kit';
import { readReaderCookie } from '#lib/server/auth/cookies.ts';
import { validateReaderSession } from '#lib/server/auth/sessions.ts';
import { isMultiAuthor } from '#lib/server/mode.ts';
import { getIdentityEmail } from '#lib/server/reader/identities.ts';
import {
	isAuthorizedReader,
	servesConsultation,
	type ResolvedShare
} from '#lib/server/sharing/index.ts';

/**
 * Whether this request may read the content behind an ACTIVE share: a
 * consultation share grants it directly (single mode), otherwise the reader needs
 * a live session bound to this very share (multi mode). A restricted share checks
 * the recipient list again here, so removing a recipient or restricting an open
 * share ends access at once instead of at session expiry. The report page and its
 * images both decide through here, so the two can never disagree.
 */
export async function mayReadShare(share: ResolvedShare, cookies: Cookies): Promise<boolean> {
	return servesConsultation(share) || (await verifiedReader(share, cookies)) !== null;
}

/** The identity of the verified reader behind this request, null when there is none. */
export async function verifiedReader(
	share: ResolvedShare,
	cookies: Cookies
): Promise<string | null> {
	if (!isMultiAuthor()) return null;
	const token = readReaderCookie(cookies);
	const session = token === null ? null : await validateReaderSession(token, share.id);
	if (session === null) return null;
	if (share.mode === 'open') return session.readerIdentityId;
	const email = await getIdentityEmail(session.readerIdentityId);
	const authorized = email !== null && (await isAuthorizedReader(share, email));
	return authorized ? session.readerIdentityId : null;
}
