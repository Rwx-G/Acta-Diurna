import { mkdtemp, readdir, readFile, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';

const env = vi.hoisted(() => ({ UPLOADS_DIR: '' }));
vi.mock('#lib/server/env.ts', () => ({ serverEnv: () => env }));

import { storeUpload } from './uploads';

const bytes = new TextEncoder().encode('data');

beforeAll(async () => {
	env.UPLOADS_DIR = await mkdtemp(join(tmpdir(), 'acta-uploads-'));
});
afterAll(() => rm(env.UPLOADS_DIR, { recursive: true, force: true }));

describe('storeUpload', () => {
	it('writes the file and returns what the insert returned', async () => {
		const path = await storeUpload('kept.csv', bytes, async (storagePath) => storagePath);
		expect(await readFile(path, 'utf8')).toBe('data');
	});

	it('leaves no file behind when the insert fails', async () => {
		await expect(
			storeUpload('lost.csv', bytes, () => Promise.reject(new Error('insert failed')))
		).rejects.toThrow('insert failed');
		expect(await readdir(env.UPLOADS_DIR)).not.toContain('lost.csv');
	});
});
