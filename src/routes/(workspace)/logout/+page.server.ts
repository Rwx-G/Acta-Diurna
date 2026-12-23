import { redirect } from '@sveltejs/kit';
import type { Actions, PageServerLoad } from './$types';
import { performLogout } from '#lib/server/auth/logout.ts';

// A visit without the form (a bookmark, a reload) must not sign anyone out.
export const load: PageServerLoad = () => redirect(303, '/reports');

export const actions: Actions = {
	default: async ({ cookies }) => {
		await performLogout(cookies);
		redirect(303, '/login');
	}
};
