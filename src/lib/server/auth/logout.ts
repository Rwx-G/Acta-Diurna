import type { Cookies } from '@sveltejs/kit';
import { deleteAuthorCookie, readAuthorCookie } from './cookies';
import { destroySession } from './sessions';

/**
 * Destroys the current author session (if the cookie verifies) and clears the
 * cookie.
 */
export async function performLogout(cookies: Cookies): Promise<void> {
	const token = readAuthorCookie(cookies);
	if (token) await destroySession(token);
	deleteAuthorCookie(cookies);
}
