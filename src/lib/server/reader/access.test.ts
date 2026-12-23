import { beforeEach, describe, expect, it, vi } from 'vitest';

const mocks = vi.hoisted(() => ({
	readReaderCookie: vi.fn(),
	validateReaderSession: vi.fn(),
	isMultiAuthor: vi.fn(),
	servesConsultation: vi.fn(),
	isAuthorizedReader: vi.fn(),
	getIdentityEmail: vi.fn()
}));
vi.mock('#lib/server/auth/cookies.ts', () => ({ readReaderCookie: mocks.readReaderCookie }));
vi.mock('#lib/server/auth/sessions.ts', () => ({
	validateReaderSession: mocks.validateReaderSession
}));
vi.mock('#lib/server/mode.ts', () => ({ isMultiAuthor: mocks.isMultiAuthor }));
vi.mock('#lib/server/reader/identities.ts', () => ({ getIdentityEmail: mocks.getIdentityEmail }));
vi.mock('#lib/server/sharing/index.ts', () => ({
	servesConsultation: mocks.servesConsultation,
	isAuthorizedReader: mocks.isAuthorizedReader
}));

import { mayReadShare } from './access';

const read = (mode: 'open' | 'restricted') =>
	mayReadShare({ id: 'share-1', mode } as never, {} as never);

beforeEach(() => {
	mocks.servesConsultation.mockReturnValue(false);
	mocks.isMultiAuthor.mockReturnValue(true);
	mocks.readReaderCookie.mockReturnValue('token');
	mocks.validateReaderSession.mockResolvedValue({ readerIdentityId: 'reader-1' });
	mocks.getIdentityEmail.mockResolvedValue('dana@example.com');
	mocks.isAuthorizedReader.mockResolvedValue(true);
});

describe('mayReadShare', () => {
	it('serves a consultation share without a session', async () => {
		mocks.servesConsultation.mockReturnValue(true);
		mocks.readReaderCookie.mockReturnValue(null);
		expect(await read('open')).toBe(true);
	});

	it('requires a live session on a verified share', async () => {
		mocks.validateReaderSession.mockResolvedValue(null);
		expect(await read('open')).toBe(false);
	});

	it('admits any verified reader on an open share', async () => {
		mocks.isAuthorizedReader.mockResolvedValue(false);
		expect(await read('open')).toBe(true);
	});

	it('ends a live session once the reader leaves the recipient list', async () => {
		expect(await read('restricted')).toBe(true);
		mocks.isAuthorizedReader.mockResolvedValue(false);
		expect(await read('restricted')).toBe(false);
	});

	it('refuses a restricted share when the identity no longer exists', async () => {
		mocks.getIdentityEmail.mockResolvedValue(null);
		expect(await read('restricted')).toBe(false);
	});
});
