import AxeBuilder from '@axe-core/playwright';
import { expect, test } from '@playwright/test';
import { E2E_BASE_URL } from './fixtures.ts';
import { createDraft, seedDocument } from './helpers.ts';

// The recurring-report loop as an author runs it: fill, publish, duplicate, refill,
// publish. The second issue must show each figure's change on the right row.
test('the next issue shows how each figure of a table changed', async ({ page }, testInfo) => {
	test.skip(testInfo.project.name === 'mobile', 'workspace is desktop-only');

	await page.goto('/settings');
	await page.getByLabel('Token name').fill(`table changes ${Date.now()}`);
	await page.getByRole('button', { name: 'Create token' }).click();
	const token = (await page.locator('.created-url').textContent())!.trim();
	const headers = { authorization: `Bearer ${token}` };
	const api = `${E2E_BASE_URL}/api/v1`;

	const pushCsv = async (reportId: string, csv: string) => {
		const response = await page.request.post(`${api}/data-sets?reportId=${reportId}`, {
			headers: { ...headers, 'content-type': 'text/csv' },
			data: csv
		});
		expect(response.status(), await response.text()).toBe(201);
	};
	const publish = async (reportId: string) => {
		const response = await page.request.post(`${api}/reports/${reportId}/publish`, { headers });
		expect(response.status(), await response.text()).toBe(200);
	};

	// The change is stamped on the published snapshot, which only a share link serves.
	const openAsReader = async (reportId: string) => {
		await page.goto(`/reports/${reportId}/share`);
		await page.getByRole('button', { name: 'Generate link' }).click();
		const url = (await page.locator('.created-url').textContent())!.trim();
		await page.goto(new URL(url).pathname);
	};

	const firstId = await createDraft(page);
	await seedDocument(page, firstId, {
		version: 1,
		title: `Table Changes ${Date.now()}`,
		sections: [
			{
				id: 'items',
				title: 'Items',
				blocks: [
					{
						type: 'table',
						id: 'open-items',
						columns: [
							{ key: 'team', label: 'Team in charge' },
							{ key: 'open', label: 'Open items' }
						],
						binding: {
							fields: [
								{ name: 'team', type: 'string', slot: { role: 'column', key: 'team', order: 0 } },
								{ name: 'open', type: 'number', slot: { role: 'column', key: 'open', order: 1 } }
							]
						}
					}
				]
			}
		]
	});

	await page.goto(`/reports/${firstId}/edit`);
	await page.getByRole('checkbox', { name: 'Column 2 shows changes' }).check();
	await expect
		.poll(async () => (await page.request.get(`${api}/reports/${firstId}`, { headers })).text())
		.toContain('"showChange":true');

	await pushCsv(firstId, 'team,open\nCore,4\nWeb,10\n');
	await publish(firstId);
	await openAsReader(firstId);
	await expect(page.getByRole('cell', { name: 'Core' })).toBeVisible();
	await expect(page.locator('.cell-change')).toHaveCount(0);

	const duplicated = await page.request.post(`${api}/reports/${firstId}/duplicate`, { headers });
	const secondId = ((await duplicated.json()) as { id: string }).id;
	await pushCsv(secondId, 'team,open\nWeb,5\nData,7\nCore,4\n');
	await publish(secondId);

	await openAsReader(secondId);
	const row = (team: string) => page.locator('tbody tr', { hasText: team });
	await expect(page.getByRole('columnheader', { name: 'Open items' })).toBeVisible();
	await expect(row('Web').locator('.cell-change')).toContainText('-5 (-50%)');
	await expect(row('Data').locator('.cell-change')).toHaveCount(0);
	await expect(row('Core').locator('.cell-change')).toContainText('no change');
	await expect(page.getByText('Changes are against the previous issue.')).toBeVisible();

	const results = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa']).analyze();
	expect(results.violations).toEqual([]);
});
