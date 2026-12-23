import { expect, test, type Locator, type Page } from '@playwright/test';
import { createDraft, seedDocument } from './helpers.ts';

// Detail pages authored entirely in the editor (Epic 11 in the UI), and pointer
// reordering over the keyboard move controls (Story 10.2).
test.skip(({ isMobile }) => isMobile, 'workspace is desktop-only');

const blockIds = (page: Page, section: string) =>
	page
		.getByRole('region', { name: `Section: ${section}` })
		.getByRole('article')
		.evaluateAll((nodes) => nodes.map((node) => node.getAttribute('data-block-id')));

/** Drags with several pointer moves, as a person does: `dragTo` jumps in one. */
async function drag(page: Page, handle: Locator, target: Locator): Promise<void> {
	await handle.scrollIntoViewIfNeeded();
	const from = (await handle.boundingBox())!;
	const to = (await target.boundingBox())!;
	await page.mouse.move(from.x + from.width / 2, from.y + from.height / 2);
	await page.mouse.down();
	await page.mouse.move(to.x + 40, to.y + 5, { steps: 12 });
	await page.mouse.up();
}

test('an author adds a detail page, links to it, and a reader opens it', async ({ page }) => {
	const reportId = await createDraft(page);
	await seedDocument(page, reportId, {
		version: 1,
		title: 'Drill-down',
		sections: [
			{
				id: 'overview',
				title: 'Overview',
				blocks: [
					{ type: 'text', id: 'intro', paragraphs: [[{ text: 'Read the full analysis' }]] },
					{
						type: 'table',
						id: 'findings',
						columns: [{ key: 'name', label: 'Name' }],
						rows: [{ name: 'First' }, { name: 'Second' }]
					}
				]
			}
		]
	});
	await page.goto(`/reports/${reportId}/edit`);

	await page.getByRole('button', { name: 'Add detail page' }).click();
	const detail = page.getByRole('region', { name: /^Section:/ }).last();
	await expect(detail).toBeFocused();
	await detail.getByLabel('Section title').fill('Full analysis');
	await detail.getByLabel('Paragraph 1, run 1 text').fill('Everything we measured.');
	const inspector = page.getByRole('complementary', { name: 'Inspector' });
	await page
		.getByRole('region', { name: 'Section: Full analysis' })
		.getByLabel('Section title')
		.click();
	await expect(inspector.getByLabel('Placement')).toHaveValue('detail');
	await expect(inspector.getByText('No link opens this page yet')).toBeVisible();

	const overview = page.getByRole('region', { name: 'Section: Overview' });
	await overview
		.getByLabel('Paragraph 1, run 1 internal link')
		.selectOption({ label: 'Detail page: Full analysis' });
	await overview
		.getByLabel('Row 1 internal link')
		.selectOption({ label: 'Detail page: Full analysis' });
	await overview.getByRole('button', { name: 'Move row 1 down' }).click();
	await expect(overview.getByLabel('Row 1 internal link')).toHaveValue('');
	await expect(overview.getByLabel('Row 2 internal link')).not.toHaveValue('');

	await page.getByRole('button', { name: 'Save', exact: true }).click();
	await expect(page.getByText('Saved at', { exact: false })).toBeVisible();
	await page.goto(`/reports/${reportId}/view`);
	const body = page.getByText('Everything we measured.');
	await expect(body).toBeHidden();
	await page.getByRole('link', { name: 'Read the full analysis' }).click();
	await expect(body).toBeVisible();
});

test('drag and drop reorders blocks and sections, and moves a block across sections', async ({
	page
}) => {
	// Tall enough to hold every card: the pointer has to stay inside the window.
	await page.setViewportSize({ width: 1280, height: 2000 });
	const text = (id: string) => ({ type: 'text', id, paragraphs: [[{ text: id }]] });
	const reportId = await createDraft(page);
	await seedDocument(page, reportId, {
		version: 1,
		title: 'Reorder',
		sections: [
			{ id: 'one', title: 'One', blocks: [text('a'), text('b')] },
			{ id: 'two', title: 'Two', blocks: [text('c')] }
		]
	});
	await page.goto(`/reports/${reportId}/edit`);
	const card = (id: string) => page.locator(`[data-block-id="${id}"]`);
	const handle = (id: string) => card(id).locator('[data-drag-handle]');

	await drag(page, handle('b'), card('a'));
	await expect.poll(() => blockIds(page, 'One')).toEqual(['b', 'a']);

	await drag(page, handle('b'), card('c'));
	await expect.poll(() => blockIds(page, 'Two')).toEqual(['b', 'c']);
	expect(await blockIds(page, 'One')).toEqual(['a']);

	// The same cross-section move without a pointer: the inspector's Section picker.
	await card('b').getByLabel('Paragraph 1, run 1 text').click();
	await page
		.getByRole('complementary', { name: 'Inspector' })
		.getByRole('combobox', { name: 'Section', exact: true })
		.selectOption({ label: 'One' });
	await expect.poll(() => blockIds(page, 'One')).toEqual(['a', 'b']);

	await drag(
		page,
		page.locator('[data-section-id="two"] [data-drag-handle]').first(),
		page.locator('[data-section-id="one"]')
	);
	const titles = () =>
		page
			.getByLabel('Section title')
			.evaluateAll((nodes) => nodes.map((node) => (node as HTMLInputElement).value));
	await expect.poll(titles).toEqual(['Two', 'One']);

	await page.getByRole('button', { name: 'Save', exact: true }).click();
	await expect(page.getByText('Saved at', { exact: false })).toBeVisible();
	await page.reload();
	expect(await titles()).toEqual(['Two', 'One']);
	expect(await blockIds(page, 'One')).toEqual(['a', 'b']);
});
