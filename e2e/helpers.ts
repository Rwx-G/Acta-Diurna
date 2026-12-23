/**
 * Shared e2e helpers for the workspace editor specs. The form-POST headers (the
 * HTTP-only CSRF Origin concession the workspace specs use) and the fresh-draft
 * factory are identical across the editor specs, so they live here and are
 * imported from one source rather than copied per file.
 */
import { expect, type Locator, type Page } from '@playwright/test';
import { E2E_BASE_URL } from './fixtures.ts';

/** Origin + form content-type for a Playwright request-context POST to a SvelteKit action. */
export const FORM_HEADERS = {
	origin: E2E_BASE_URL,
	'content-type': 'application/x-www-form-urlencoded'
};

/**
 * Creates a fresh draft report and returns its id. A new draft per test keeps the
 * spec isolated from the shared fixtures and from other tests' writes.
 */
export async function createDraft(page: Page): Promise<string> {
	const created = await page.request.post(`${E2E_BASE_URL}/reports/new`, {
		headers: FORM_HEADERS,
		form: {},
		maxRedirects: 0,
		failOnStatusCode: false
	});
	const body = (await created.json()) as { location?: string };
	const reportId = body.location?.match(/^\/reports\/([0-9a-f-]+)\/edit$/)?.[1];
	expect(reportId).toBeTruthy();
	return reportId!;
}

/** Picks the newest data set with this file name: the lists show the upload date after it. */
export async function selectDataSet(select: Locator, filename: string): Promise<void> {
	const option = select.locator('option', { hasText: filename }).first();
	await select.selectOption((await option.getAttribute('value')) ?? '');
}

/**
 * Seeds a draft's document through the editor's OWN validated save action (`?/save`),
 * the single write path every producer uses, so a spec can start from a richer
 * document (declared scales, scale-driven blocks) than the empty starter without a
 * second write seam. Scales are now editable in the UI (see `editor-scales.e2e.ts`),
 * but seeding them here stays the faster setup for a scale-DRIVEN block test that only
 * needs the blocks exercised in the UI, not the scale declaration itself.
 * Posts the document JSON; asserts the action returned 200.
 */
export async function seedDocument(page: Page, reportId: string, document: unknown): Promise<void> {
	const response = await page.request.post(`${E2E_BASE_URL}/reports/${reportId}/edit?/save`, {
		headers: FORM_HEADERS,
		form: { document: JSON.stringify(document) },
		failOnStatusCode: false
	});
	expect(response.status()).toBe(200);
}
