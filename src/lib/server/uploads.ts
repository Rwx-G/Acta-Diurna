import { mkdir, unlink, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { serverEnv } from '#lib/server/env.ts';

/**
 * Writes an uploaded file, then runs `record` to insert the row that owns it. The
 * purge finds files through their rows, so a file whose insert failed would stay on
 * the volume forever: it is removed before the error goes up.
 */
export async function storeUpload<Row>(
	storedName: string,
	bytes: Uint8Array,
	record: (storagePath: string) => Promise<Row>
): Promise<Row> {
	const uploadsDir = serverEnv().UPLOADS_DIR;
	const storagePath = join(uploadsDir, storedName);
	await mkdir(uploadsDir, { recursive: true });
	await writeFile(storagePath, bytes);
	try {
		return await record(storagePath);
	} catch (error) {
		await unlink(storagePath).catch(() => undefined);
		throw error;
	}
}
