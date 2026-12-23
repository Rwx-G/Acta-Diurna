import { randomUUID } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { expect, test } from '@playwright/test';
import argon2 from 'argon2';
import { drizzle } from 'drizzle-orm/node-postgres';
import pg from 'pg';
import { purgeOrphanAssets, purgeOrphanDataSets } from '../src/lib/server/maintenance/purge.ts';
import { DB_URL_FILE, E2E_BASE_URL } from './fixtures.ts';
import { PIXEL_PNG } from './fixtures/image.ts';
import { createDraft, FORM_HEADERS, seedDocument } from './helpers.ts';

// Image assets end to end (FR1): an author uploads a picture in the editor, sees
// it, publishes, and a reader sees it through the share - and ONLY through a live
// share whose published snapshot references it.

const ALT = 'Network topology';

function imageDocument(assetId: string) {
	return {
		version: 1,
		title: 'Image report',
		sections: [
			{
				id: 'overview',
				title: 'Overview',
				blocks: [{ type: 'image', id: 'topology', assetId, alt: ALT }]
			}
		]
	};
}

async function uploadAsset(page: import('@playwright/test').Page): Promise<string> {
	const response = await page.request.post(`${E2E_BASE_URL}/assets`, {
		headers: { origin: E2E_BASE_URL, 'content-type': 'image/png' },
		data: PIXEL_PNG
	});
	expect(response.status()).toBe(201);
	return ((await response.json()) as { asset: { id: string } }).asset.id;
}

test.skip(({ isMobile }) => isMobile, 'workspace is desktop-only');

test('upload in the editor, publish, read through the share, then revoke', async ({ page }) => {
	const reportId = await createDraft(page);
	await page.goto(`/reports/${reportId}/edit`);
	await page.getByRole('button', { name: '+ Add block' }).click();
	await page.getByRole('button', { name: 'Add a Image block' }).click();
	const editor = page.getByRole('article', { name: 'image block' });
	await editor
		.getByLabel('Image file')
		.setInputFiles({ name: 'topology.png', mimeType: 'image/png', buffer: PIXEL_PNG });
	await expect(editor.getByText('topology.png uploaded.')).toBeVisible();
	const assetId = await editor.getByLabel('Asset reference').inputValue();
	expect(assetId).toMatch(/^[0-9a-f-]{36}$/);

	await seedDocument(page, reportId, imageDocument(assetId));
	await page.goto(`/reports/${reportId}/view`);
	const authorImage = page.getByRole('img', { name: ALT });
	await expect
		.poll(() => authorImage.evaluate((img: HTMLImageElement) => img.naturalWidth))
		.toBe(1);

	const unreferencedId = await uploadAsset(page);
	await page.request.post(`${E2E_BASE_URL}/reports/${reportId}/edit?/publish`, {
		headers: FORM_HEADERS,
		form: {}
	});
	await page.goto(`/reports/${reportId}/share`);
	await page.getByRole('button', { name: 'Generate link' }).click();
	const shareUrl = (await page.locator('.created-url').textContent())!.trim();
	const sharePath = new URL(shareUrl).pathname;

	// The runner hands new contexts the author's saved session; clear it so this one
	// is a genuinely anonymous reader.
	const reader = await page
		.context()
		.browser()!
		.newContext({
			baseURL: E2E_BASE_URL,
			storageState: { cookies: [], origins: [] }
		});
	try {
		const readerPage = await reader.newPage();
		await readerPage.goto(sharePath);
		const readerImage = readerPage.getByRole('img', { name: ALT });
		await expect(readerImage).toHaveAttribute('src', `${sharePath}/assets/${assetId}`);
		await expect
			.poll(() => readerImage.evaluate((img: HTMLImageElement) => img.naturalWidth))
			.toBe(1);

		const read = async (path: string) =>
			(await reader.request.get(path, { maxRedirects: 0, failOnStatusCode: false })).status();
		// The published snapshot is the only thing a share opens.
		expect(await read(`${sharePath}/assets/${unreferencedId}`)).toBe(404);
		// The workspace route stays behind the author session.
		expect(await read(`/assets/${assetId}`)).toBe(303);

		await page.reload();
		const row = page.locator('.share-list li').first();
		await row.getByRole('button', { name: 'Revoke', exact: true }).click();
		await row.getByRole('button', { name: 'Confirm revoke?' }).click();
		await expect(row.locator('.chip.revoked')).toBeVisible();
		expect(await read(`${sharePath}/assets/${assetId}`)).toBe(404);
	} finally {
		await reader.close();
	}
});

test('an image that no longer exists shows a labelled frame', async ({ page }) => {
	const reportId = await createDraft(page);
	await seedDocument(page, reportId, imageDocument('0190c0de-0000-7000-8000-000000000000'));
	await page.goto(`/reports/${reportId}/view`);
	await expect(page.getByText('Image unavailable')).toBeVisible();
	await expect(page.getByRole('img', { name: ALT })).toBeVisible();
});

test('the API stores an image and refuses an SVG', async ({ page }) => {
	await page.goto('/settings');
	await page.getByLabel('Token name').fill('e2e images');
	await page.getByRole('button', { name: 'Create token' }).click();
	const token = (await page.locator('.created-url').textContent())!.trim();
	const post = (data: Buffer, headers: Record<string, string>) =>
		page.request.post(`${E2E_BASE_URL}/api/v1/assets`, { headers, data, failOnStatusCode: false });
	const auth = { authorization: `Bearer ${token}`, 'content-type': 'image/png' };

	const stored = await post(PIXEL_PNG, auth);
	expect(stored.status()).toBe(201);
	expect((await stored.json()).asset).toMatchObject({ mimeType: 'image/png' });
	expect(
		(await post(Buffer.from('<svg xmlns="http://www.w3.org/2000/svg"/>'), auth)).status()
	).toBe(415);
	expect((await post(PIXEL_PNG, { 'content-type': 'image/png' })).status()).toBe(401);
});

/** The sweep resolves UPLOADS_DIR from the environment, which this process lacks. */
async function sweepPool(): Promise<pg.Pool> {
	const databaseUrl = readFileSync(DB_URL_FILE, 'utf8').trim();
	Object.assign(process.env, {
		DATABASE_URL: databaseUrl,
		ORIGIN: E2E_BASE_URL,
		SESSION_SECRET: 'e2e-session-secret-at-least-32-characters-long',
		AUTHOR_PASSWORD_HASH: await argon2.hash('unused by the sweep')
	});
	return new pg.Pool({ connectionString: databaseUrl });
}

test('the purge keeps an aged data set a block is still bound to', async ({ page }) => {
	const pool = await sweepPool();
	const [boundId, orphanId] = [randomUUID(), randomUUID()];
	try {
		await pool.query(
			`insert into data_sets (id, filename, source_format, fields, injected_at, storage_path)
			 select id, 'aged.csv', 'csv', '[]', now() - interval '40 days', 'missing.csv'
			 from unnest($1::uuid[]) as id`,
			[[boundId, orphanId]]
		);
		const reportId = await createDraft(page);
		await seedDocument(page, reportId, {
			version: 1,
			title: 'Bound',
			sections: [
				{
					id: 'data',
					title: 'Data',
					blocks: [
						{
							type: 'table',
							id: 'bound-table',
							columns: [{ key: 'a', label: 'A' }],
							binding: { dataSetId: boundId, fields: [{ name: 'a', type: 'string' }] }
						}
					]
				}
			]
		});

		await purgeOrphanDataSets(drizzle(pool), new Date(), 30);

		const { rows } = await pool.query('select id from data_sets where id = any($1::uuid[])', [
			[boundId, orphanId]
		]);
		expect(rows.map((row) => row.id)).toEqual([boundId]);
	} finally {
		await pool.end();
	}
});

test('the purge removes aged images that no document references', async ({ page }) => {
	const [usedId, orphanId, freshId] = [
		await uploadAsset(page),
		await uploadAsset(page),
		await uploadAsset(page)
	];
	const reportId = await createDraft(page);
	await seedDocument(page, reportId, imageDocument(usedId.toUpperCase()));

	const pool = await sweepPool();
	try {
		await pool.query(
			"update assets set created_at = now() - interval '40 days' where id = any($1::uuid[])",
			[[usedId, orphanId]]
		);
		await purgeOrphanAssets(drizzle(pool), new Date(), 30);
		const { rows } = await pool.query('select id from assets where id = any($1::uuid[])', [
			[usedId, orphanId, freshId]
		]);
		expect(rows.map((row) => row.id).sort()).toEqual([usedId, freshId].sort());
	} finally {
		await pool.end();
	}
});
