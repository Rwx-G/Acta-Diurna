import { isRedirect, type ActionFailure } from '@sveltejs/kit';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { saveReportAsSkeleton, type Skeleton } from '#lib/server/skeletons/skeletons.ts';
import {
	deleteDraft,
	duplicateReport,
	listReports,
	type Report,
	type ReportSummary
} from '#lib/server/documents/reports.ts';
import { AppError } from '#lib/server/problem.ts';
import { actions, load } from './+page.server';

const TEST_SCOPE = { authorId: '01970000-0000-7000-8000-0000000000aa' };

vi.mock('#lib/server/authors/index.ts', () => ({
	resolveAuthorScope: () => Promise.resolve({ authorId: '01970000-0000-7000-8000-0000000000aa' })
}));
vi.mock('#lib/server/skeletons/skeletons.ts', () => ({ saveReportAsSkeleton: vi.fn() }));
vi.mock('#lib/server/documents/reports.ts', () => ({
	deleteDraft: vi.fn(),
	duplicateReport: vi.fn(),
	listReports: vi.fn()
}));

const saveReportAsSkeletonMock = vi.mocked(saveReportAsSkeleton);
const deleteDraftMock = vi.mocked(deleteDraft);
const duplicateReportMock = vi.mocked(duplicateReport);
const listReportsMock = vi.mocked(listReports);

type DeleteAction = typeof actions.delete;

function deleteEvent(formData: FormData): Parameters<DeleteAction>[0] {
	return {
		request: new Request('http://localhost/reports?/delete', { method: 'POST', body: formData }),
		locals: { authorSession: null }
	} as Parameters<DeleteAction>[0];
}

type DuplicateAction = typeof actions.duplicate;

function duplicateEvent(formData: FormData): Parameters<DuplicateAction>[0] {
	return {
		request: new Request('http://localhost/reports?/duplicate', { method: 'POST', body: formData }),
		locals: { authorSession: null }
	} as Parameters<DuplicateAction>[0];
}

beforeEach(() => {
	vi.clearAllMocks();
});

describe('load', () => {
	it('returns the report summaries from the documents service', async () => {
		const summaries: ReportSummary[] = [
			{
				id: '01970000-0000-7000-8000-000000000001',
				title: 'Weekly Ops',
				status: 'draft',
				updatedAt: new Date('2026-06-12T09:00:00Z')
			}
		];
		listReportsMock.mockResolvedValue({ items: summaries, nextCursor: 'next' });

		const result = await load({
			locals: { authorSession: null },
			url: new URL('http://localhost/reports?cursor=here')
		} as Parameters<typeof load>[0]);

		expect(listReportsMock).toHaveBeenCalledExactlyOnceWith(TEST_SCOPE, { cursor: 'here' });
		expect(result).toEqual({ reports: summaries, nextCursor: 'next' });
	});
});

describe('delete action', () => {
	it('deletes the draft named by the posted id', async () => {
		const data = new FormData();
		data.set('id', '01970000-0000-7000-8000-000000000001');

		const result = await actions.delete(deleteEvent(data));

		expect(deleteDraftMock).toHaveBeenCalledExactlyOnceWith(
			'01970000-0000-7000-8000-000000000001',
			TEST_SCOPE
		);
		expect(result).toEqual({ deleted: true });
	});

	it('fails 400 when the id is missing', async () => {
		const result = (await actions.delete(deleteEvent(new FormData()))) as ActionFailure<{
			message: string;
		}>;

		expect(result.status).toBe(400);
		expect(deleteDraftMock).not.toHaveBeenCalled();
	});

	it('surfaces the service 409 for a published report', async () => {
		deleteDraftMock.mockRejectedValue(
			new AppError({
				status: 409,
				title: 'Report is published',
				type: '/problems/report-published',
				detail: 'Published reports cannot be deleted.'
			})
		);
		const data = new FormData();
		data.set('id', '01970000-0000-7000-8000-000000000001');

		const result = (await actions.delete(deleteEvent(data))) as ActionFailure<{
			message: string;
		}>;

		expect(result.status).toBe(409);
		expect(result.data.message).toBe('Published reports cannot be deleted.');
	});
});

describe('duplicate action', () => {
	it('duplicates the report named by the posted id and redirects to its editor', async () => {
		duplicateReportMock.mockResolvedValue({
			id: '01970000-0000-7000-8000-0000000000ff'
		} as Report);
		const data = new FormData();
		data.set('id', '01970000-0000-7000-8000-000000000001');

		try {
			await actions.duplicate(duplicateEvent(data));
			expect.unreachable('duplicate must redirect');
		} catch (thrown) {
			expect(
				isRedirect(thrown) &&
					thrown.status === 303 &&
					thrown.location === '/reports/01970000-0000-7000-8000-0000000000ff/edit'
			).toBe(true);
		}
		expect(duplicateReportMock).toHaveBeenCalledExactlyOnceWith(
			'01970000-0000-7000-8000-000000000001',
			TEST_SCOPE
		);
	});

	it('fails 400 when the id is missing', async () => {
		const result = (await actions.duplicate(duplicateEvent(new FormData()))) as ActionFailure<{
			message: string;
		}>;

		expect(result.status).toBe(400);
		expect(duplicateReportMock).not.toHaveBeenCalled();
	});

	it('surfaces the service 404 for an unknown id', async () => {
		duplicateReportMock.mockRejectedValue(
			new AppError({
				status: 404,
				title: 'Report not found',
				type: '/problems/report-not-found'
			})
		);
		const data = new FormData();
		data.set('id', '01970000-0000-7000-8000-00000000dead');

		const result = (await actions.duplicate(duplicateEvent(data))) as ActionFailure<{
			message: string;
		}>;

		expect(result.status).toBe(404);
		expect(result.data.message).toBe('Report not found');
	});
});

describe('save-skeleton action', () => {
	it('saves the posted report and returns the skeleton name', async () => {
		saveReportAsSkeletonMock.mockResolvedValue({ name: 'Weekly Ops' } as Skeleton);
		const data = new FormData();
		data.set('id', 'report-1');

		const result = await actions['save-skeleton'](duplicateEvent(data) as never);

		expect(saveReportAsSkeletonMock).toHaveBeenCalledExactlyOnceWith('report-1', TEST_SCOPE);
		expect(result).toEqual({ savedSkeleton: 'Weekly Ops' });
	});
});
