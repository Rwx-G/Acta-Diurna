import { fail, redirect } from '@sveltejs/kit';
import type { Actions } from './$types';
import { resolveAuthorScope } from '#lib/server/authors/index.ts';
import { MAX_DOCUMENT_BYTES } from '#lib/editor/index.ts';
import { AppError } from '#lib/server/problem.ts';
import { saveSkeleton } from '#lib/server/skeletons/skeletons.ts';

export const actions: Actions = {
	save: async ({ request, locals }) => {
		const data = await request.formData();
		const raw = data.get('document');
		if (typeof raw !== 'string') {
			// The composer always posts the serialized structure with JS; a missing
			// payload means a no-JS post, which the structure-first composer does not
			// support (workspace is desktop-only, JS-required - 1.5 accepted gap).
			return fail(400, { message: 'Composing a skeleton requires JavaScript.', errors: [] });
		}
		if (raw.length > MAX_DOCUMENT_BYTES) {
			// Reject an oversized payload before JSON.parse spends memory on it.
			return fail(413, { message: 'Skeleton payload is too large.', errors: [] });
		}
		let structureInput: unknown;
		try {
			structureInput = JSON.parse(raw);
		} catch {
			return fail(400, { message: 'Malformed skeleton payload.', errors: [] });
		}
		try {
			await saveSkeleton(structureInput, await resolveAuthorScope(locals.authorSession?.authorId));
		} catch (thrown) {
			if (thrown instanceof AppError) {
				return fail(thrown.status, {
					message: thrown.detail ?? thrown.title,
					errors: thrown.errors ?? []
				});
			}
			throw thrown;
		}
		// Persisted: land on the library where the new skeleton is now listed (FR9).
		redirect(303, '/skeletons');
	}
};
