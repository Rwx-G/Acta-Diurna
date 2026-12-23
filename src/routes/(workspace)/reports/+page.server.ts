import { fail, redirect } from '@sveltejs/kit';
import type { Actions, PageServerLoad } from './$types';
import { resolveAuthorScope } from '#lib/server/authors/index.ts';
import { deleteDraft, duplicateReport, listReports } from '#lib/server/documents/reports.ts';
import { AppError } from '#lib/server/problem.ts';
import { runAction } from '#lib/server/action.ts';
import { saveReportAsSkeleton } from '#lib/server/skeletons/skeletons.ts';

export const load: PageServerLoad = async ({ locals, url }) => {
	const page = await listReports(await resolveAuthorScope(locals.authorSession?.authorId), {
		cursor: url.searchParams.get('cursor') ?? undefined
	});
	return { reports: page.items, nextCursor: page.nextCursor };
};

export const actions: Actions = {
	delete: async ({ request, locals }) => {
		const data = await request.formData();
		const id = data.get('id');
		if (typeof id !== 'string') return fail(400, { message: 'Missing report id.' });
		try {
			await deleteDraft(id, await resolveAuthorScope(locals.authorSession?.authorId));
		} catch (thrown) {
			if (thrown instanceof AppError) {
				return fail(thrown.status, { message: thrown.detail ?? thrown.title });
			}
			throw thrown;
		}
		return { deleted: true };
	},
	'save-skeleton': async ({ request, locals }) => {
		const data = await request.formData();
		return runAction(
			async () => {
				const skeleton = await saveReportAsSkeleton(
					String(data.get('id') ?? ''),
					await resolveAuthorScope(locals.authorSession?.authorId)
				);
				return { savedSkeleton: skeleton.name };
			},
			(problem) => ({ message: problem.message })
		);
	},
	// Duplicate any report into a fresh draft (FR10) and open it in the editor.
	duplicate: async ({ request, locals }) => {
		const data = await request.formData();
		const id = data.get('id');
		if (typeof id !== 'string') return fail(400, { message: 'Missing report id.' });
		let newId: string;
		try {
			const report = await duplicateReport(
				id,
				await resolveAuthorScope(locals.authorSession?.authorId)
			);
			newId = report.id;
		} catch (thrown) {
			if (thrown instanceof AppError) {
				return fail(thrown.status, { message: thrown.detail ?? thrown.title });
			}
			throw thrown;
		}
		redirect(303, `/reports/${newId}/edit`);
	}
};
