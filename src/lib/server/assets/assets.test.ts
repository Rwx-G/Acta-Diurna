import { mkdtemp, readFile, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterAll, beforeEach, describe, expect, it, vi } from 'vitest';
import type { AssetRow } from '#lib/server/db/schema.ts';

const uploadsDir = await mkdtemp(join(tmpdir(), 'acta-assets-'));
const inserted = vi.hoisted(() => [] as AssetRow[]);

vi.mock('#lib/server/env.ts', () => ({ serverEnv: () => ({ UPLOADS_DIR: uploadsDir }) }));
vi.mock('#lib/server/mode.ts', () => ({ isMultiAuthor: () => false }));
vi.mock('#lib/server/db/client.ts', () => ({
	getDb: () => ({
		insert: () => ({ values: async (row: AssetRow) => void inserted.push(row) })
	})
}));

const { assetResponse, MAX_ASSET_BYTES, storeAsset, storeAssetFromRequest } =
	await import('./assets.ts');

const scope = { authorId: '01970000-0000-7000-8000-0000000000aa' };
const PNG = new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 1, 2, 3]);

function upload(body: Uint8Array | null, headers: Record<string, string> = {}): Request {
	return new Request('http://localhost/assets', {
		method: 'POST',
		headers,
		body: body && body.slice().buffer
	});
}

beforeEach(() => void (inserted.length = 0));
afterAll(() => rm(uploadsDir, { recursive: true, force: true }));

describe('storeAsset', () => {
	it('stores the bytes under a generated name with the detected type and the owner', async () => {
		const asset = await storeAsset({ bytes: PNG, filename: '../../evil.svg', scope });
		expect(asset).toMatchObject({
			filename: '../../evil.svg',
			mimeType: 'image/png',
			byteSize: 11
		});
		expect(inserted[0].ownerId).toBe(scope.authorId);
		expect(inserted[0].storagePath).toBe(join(uploadsDir, `${asset.id}.png`));
		expect(new Uint8Array(await readFile(inserted[0].storagePath))).toEqual(PNG);
	});

	it('refuses bytes that are not a supported image', async () => {
		const bytes = new TextEncoder().encode('<svg/>');
		await expect(storeAsset({ bytes, filename: 'a.png', scope })).rejects.toMatchObject({
			status: 415
		});
		expect(inserted).toHaveLength(0);
	});

	it('refuses an image over the limit', async () => {
		const bytes = new Uint8Array(MAX_ASSET_BYTES + 1);
		bytes.set(PNG);
		await expect(storeAsset({ bytes, filename: 'a.png', scope })).rejects.toMatchObject({
			status: 413
		});
	});
});

describe('storeAssetFromRequest', () => {
	it('decodes the percent-encoded filename', async () => {
		const request = upload(PNG, { 'x-filename': encodeURIComponent('schéma réseau.png') });
		expect((await storeAssetFromRequest(request, scope)).filename).toBe('schéma réseau.png');
	});

	it('refuses an empty body', async () => {
		await expect(storeAssetFromRequest(upload(null), scope)).rejects.toMatchObject({ status: 400 });
	});

	it('stops reading a body over the limit even when no length is declared', async () => {
		await expect(
			storeAssetFromRequest(upload(new Uint8Array(MAX_ASSET_BYTES + 1)), scope)
		).rejects.toMatchObject({ status: 413 });
	});
});

describe('assetResponse', () => {
	it('serves the bytes inertly and answers a matching ETag with 304', async () => {
		await storeAsset({ bytes: PNG, filename: 'a.png', scope });
		const response = await assetResponse(inserted[0], new Request('http://localhost/'));
		expect(response.headers.get('content-type')).toBe('image/png');
		expect(response.headers.get('content-security-policy')).toContain('sandbox');
		expect(new Uint8Array(await response.arrayBuffer())).toEqual(PNG);

		const etag = response.headers.get('etag')!;
		const cached = await assetResponse(
			inserted[0],
			new Request('http://localhost/', { headers: { 'if-none-match': etag } })
		);
		expect(cached.status).toBe(304);
	});

	it('reports a file missing from the volume as not found', async () => {
		await storeAsset({ bytes: PNG, filename: 'a.png', scope });
		const row = { ...inserted[0], storagePath: join(uploadsDir, 'gone.png') };
		await expect(assetResponse(row, new Request('http://localhost/'))).rejects.toMatchObject({
			status: 404
		});
	});
});
