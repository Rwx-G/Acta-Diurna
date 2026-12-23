import { isRedirect } from '@sveltejs/kit';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { performLogout } from '#lib/server/auth/logout.ts';
import { actions, load } from './+page.server';

vi.mock('#lib/server/auth/logout.ts', () => ({ performLogout: vi.fn() }));

const logout = vi.mocked(performLogout);

async function redirectOf(run: () => unknown): Promise<string | null> {
	try {
		await run();
		return null;
	} catch (thrown) {
		return isRedirect(thrown) && thrown.status === 303 ? thrown.location : null;
	}
}

beforeEach(() => {
	vi.clearAllMocks();
});

describe('logout page', () => {
	it('signs out on the form post and goes to /login', async () => {
		const event = { cookies: {} } as Parameters<typeof actions.default>[0];
		expect(await redirectOf(() => actions.default(event))).toBe('/login');
		expect(logout).toHaveBeenCalledExactlyOnceWith({});
	});

	it('does not sign out on a plain visit', async () => {
		expect(await redirectOf(() => load({} as Parameters<typeof load>[0]))).toBe('/reports');
		expect(logout).not.toHaveBeenCalled();
	});
});
