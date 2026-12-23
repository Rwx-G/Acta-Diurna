/**
 * Image assets (FR1): the files an image block references by `assetId`. Bytes
 * live on the uploads volume under a UUIDv7 name (never the client filename), the
 * owner-scoped metadata row lives in `assets`.
 *
 * Two reads, one per realm: an author reads their own assets (`getAsset`), a
 * reader only reads an asset that the shared report's PUBLISHED snapshot actually
 * references (`getPublishedAsset`), so a share never becomes a way to fetch
 * arbitrary files by id.
 */
import { open, type FileHandle } from 'node:fs/promises';
import { Readable } from 'node:stream';
import { and, eq, sql } from 'drizzle-orm';
import { ownerFilter, ownerForInsert, type AuthorScope } from '#lib/server/authors/index.ts';
import { getDb } from '#lib/server/db/client.ts';
import { UUID_PATTERN, uuidv7 } from '#lib/server/db/ids.ts';
import { assets, reports, type AssetRow } from '#lib/server/db/schema.ts';
import { readStreamToCap, tooLarge } from '#lib/server/ingestion/index.ts';
import { AppError } from '#lib/server/problem.ts';
import { storeUpload } from '#lib/server/uploads.ts';
import { IMAGE_EXTENSIONS, sniffImageType } from './sniff.ts';

export const MAX_ASSET_BYTES = 10_000_000;

export interface Asset {
	id: string;
	filename: string;
	mimeType: string;
	byteSize: number;
	createdAt: Date;
}

function toAsset(row: AssetRow): Asset {
	return {
		id: row.id,
		filename: row.filename,
		mimeType: row.mimeType,
		byteSize: row.byteSize,
		createdAt: row.createdAt
	};
}

function assetNotFound(): AppError {
	return new AppError({
		status: 404,
		title: 'Image not found',
		type: '/problems/asset-not-found'
	});
}

export interface StoreAssetInput {
	bytes: Uint8Array;
	filename: string;
	scope: AuthorScope;
}

export async function storeAsset({ bytes, filename, scope }: StoreAssetInput): Promise<Asset> {
	if (bytes.byteLength > MAX_ASSET_BYTES) throw tooLarge(MAX_ASSET_BYTES);

	const mimeType = sniffImageType(bytes);
	if (mimeType === null) {
		throw new AppError({
			status: 415,
			title: 'Unsupported image type',
			type: '/problems/unsupported-image',
			detail: 'This file is not a supported image. Upload a PNG, JPEG, GIF or WebP file.'
		});
	}

	const id = uuidv7();
	const row = {
		id,
		ownerId: ownerForInsert(scope),
		filename,
		mimeType,
		byteSize: bytes.byteLength,
		createdAt: new Date()
	};
	return storeUpload(`${id}.${IMAGE_EXTENSIONS[mimeType]}`, bytes, async (storagePath) => {
		const stored: AssetRow = { ...row, storagePath };
		await getDb().insert(assets).values(stored);
		return toAsset(stored);
	});
}

/**
 * Stores the image sent as a raw request body (the workspace and the API share
 * this transport). The declared length is only a fast rejection; the streaming
 * read is the real bound.
 */
export async function storeAssetFromRequest(request: Request, scope: AuthorScope): Promise<Asset> {
	if (Number(request.headers.get('content-length')) > MAX_ASSET_BYTES) {
		throw tooLarge(MAX_ASSET_BYTES);
	}
	const bytes = request.body
		? await readStreamToCap(request.body, MAX_ASSET_BYTES)
		: new Uint8Array();
	if (bytes.byteLength === 0) {
		throw new AppError({
			status: 400,
			title: 'Malformed request',
			type: '/problems/malformed-request',
			detail: 'The request body is empty; send the image bytes.'
		});
	}
	return storeAsset({ bytes, filename: readFilename(request), scope });
}

/** The label from `X-Filename`, percent-decoded: headers cannot carry non-Latin-1 names. */
function readFilename(request: Request): string {
	const raw = request.headers.get('x-filename')?.trim();
	if (!raw) return 'image';
	try {
		// A control character is never part of a name, and PostgreSQL refuses NUL.
		return (
			decodeURIComponent(raw)
				.replace(/\p{Cc}/gu, '')
				.slice(0, 300) || 'image'
		);
	} catch {
		return raw.slice(0, 300);
	}
}

export async function getAsset(id: string, scope: AuthorScope): Promise<AssetRow> {
	if (!UUID_PATTERN.test(id)) throw assetNotFound();
	const [row] = await getDb()
		.select()
		.from(assets)
		.where(and(eq(assets.id, id), ownerFilter(scope, assets.ownerId)))
		.limit(1);
	if (!row) throw assetNotFound();
	return row;
}

/**
 * The asset when `reportId` is published, its snapshot references the asset, and
 * both belong to the same author; null otherwise. The owner match stops an author
 * from publishing another author's image by pasting its id.
 */
export async function getPublishedAsset(id: string, reportId: string): Promise<AssetRow | null> {
	if (!UUID_PATTERN.test(id)) return null;
	const [match] = await getDb()
		.select({ asset: assets })
		.from(assets)
		.innerJoin(reports, eq(reports.ownerId, assets.ownerId))
		.where(
			and(
				eq(assets.id, id),
				eq(reports.id, reportId),
				eq(reports.status, 'published'),
				sql`exists (
					select 1
					from jsonb_path_query(${reports.publishedDocument}, '$.sections[*].blocks[*].assetId') as ref
					where lower(ref #>> '{}') = ${id}
				)`
			)
		)
		.limit(1);
	return match?.asset ?? null;
}

/**
 * Serves the stored bytes. `no-cache` with an ETag lets the browser keep the file
 * but makes it ask again every time, so a revoked share stops serving at once.
 */
export async function assetResponse(row: AssetRow, request: Request): Promise<Response> {
	const headers = {
		'cache-control': 'private, no-cache',
		etag: `"${row.id}"`,
		'content-security-policy': "default-src 'none'; sandbox"
	};
	if (request.headers.get('if-none-match') === headers.etag) {
		return new Response(null, { status: 304, headers });
	}

	// Streamed: a page of images requested by several readers would otherwise hold
	// every file in memory at once.
	let file: FileHandle;
	try {
		file = await open(row.storagePath);
	} catch (error) {
		if ((error as NodeJS.ErrnoException).code === 'ENOENT') throw assetNotFound();
		throw error;
	}
	const { size } = await file.stat();
	return new Response(Readable.toWeb(file.createReadStream()) as ReadableStream, {
		headers: {
			...headers,
			'content-type': row.mimeType,
			'content-length': String(size)
		}
	});
}
