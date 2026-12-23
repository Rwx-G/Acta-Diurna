import { beforeEach, describe, expect, it, vi } from 'vitest';
import { recordVisit } from './identities';

const db = vi.hoisted(() => ({ recent: [] as { id: string }[], inserted: [] as unknown[] }));

vi.mock('#lib/server/db/client.ts', () => ({
	getDb: () => ({
		select: () => ({
			from: () => ({ where: () => ({ limit: () => Promise.resolve(db.recent) }) })
		}),
		insert: () => ({
			values: (row: unknown) => {
				db.inserted.push(row);
				return Promise.resolve();
			}
		})
	})
}));

beforeEach(() => {
	db.recent = [];
	db.inserted = [];
});

describe('recordVisit', () => {
	it('adds an audit row when the reader comes back', async () => {
		await recordVisit('reader-1', 'share-1', 'report-1');
		expect(db.inserted).toHaveLength(1);
		expect(db.inserted[0]).toMatchObject({ readerIdentityId: 'reader-1', shareId: 'share-1' });
	});

	it('does not count a reload within the same visit', async () => {
		db.recent = [{ id: 'access-1' }];
		await recordVisit('reader-1', 'share-1', 'report-1');
		expect(db.inserted).toHaveLength(0);
	});
});
