/**
 * Installs an image the way an operator does, with the shipped `docker-compose.yml`, and
 * uses it over HTTP: sign in, create a token, write a report, push data, publish.
 *
 *   node scripts/image-test.ts <image>              installs it from nothing
 *   node scripts/image-test.ts <image> <previous>   installs <previous>, uses it, then
 *                                                   upgrades to <image> on the same volumes
 *
 * It runs under a compose project of its own, whose volumes it deletes at the end.
 */
import { execFileSync } from 'node:child_process';
import { randomBytes } from 'node:crypto';
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { setTimeout as sleep } from 'node:timers/promises';
import { isDeepStrictEqual } from 'node:util';

const [image, previous] = process.argv.slice(2);
if (!image) {
	console.error('Usage: node scripts/image-test.ts <image> [<previous image>]');
	process.exit(1);
}

const PORT = process.env.IMAGE_TEST_PORT ?? '3987';
const base = `http://localhost:${PORT}`;
const password = randomBytes(12).toString('hex');
const folder = mkdtempSync(join(tmpdir(), 'acta-image-'));
const envFile = join(folder, 'settings');
const override = join(folder, 'image.yml');

function docker(...args: string[]): string {
	return execFileSync('docker', args, {
		encoding: 'utf8',
		stdio: ['ignore', 'pipe', 'inherit']
	}).trim();
}

function compose(...args: string[]): string {
	const files = ['-f', 'docker-compose.yml', '-f', override];
	return docker('compose', '-p', 'acta-image-test', '--env-file', envFile, ...files, ...args);
}

async function start(name: string): Promise<void> {
	writeFileSync(
		override,
		`services:\n  app:\n    build: !reset null\n    image: ${name}\n    pull_policy: never\n`
	);
	compose('up', '-d', '--wait', '--wait-timeout', '120');
	// The first request can pick up a connection kept open to the previous container.
	for (let attempt = 0; attempt < 20; attempt += 1) {
		const answer = await fetch(`${base}/healthz`).catch(() => null);
		if (answer?.ok) return;
		await sleep(500);
	}
	throw new Error(`FAILED: ${name} does not answer`);
}

function check(what: string, passed: boolean): void {
	if (!passed) throw new Error(`FAILED: ${what}`);
	console.log(`ok  ${what}`);
}

async function submit(path: string, fields: Record<string, string>, cookie = '') {
	return fetch(base + path, {
		method: 'POST',
		redirect: 'manual',
		headers: { origin: base, cookie },
		body: new URLSearchParams(fields)
	});
}

async function signIn(): Promise<string> {
	const answer = await submit('/login?/password', { password });
	const cookie = answer.headers
		.getSetCookie()
		.map((value) => value.split(';')[0])
		.join('; ');
	const home = await fetch(`${base}/reports`, { redirect: 'manual', headers: { cookie } });
	check('the author signs in', cookie !== '' && home.status === 200);
	return cookie;
}

async function api(token: string, method: string, path: string, body?: string, type?: string) {
	const headers = new Headers({ authorization: `Bearer ${token}` });
	if (type) headers.set('content-type', type);
	const answer = await fetch(`${base}/api/v1${path}`, { method, headers, body });
	if (!answer.ok) throw new Error(`${method} ${path}: ${answer.status} ${await answer.text()}`);
	return answer.json();
}

async function writeReport(token: string): Promise<string> {
	const document = {
		version: 1,
		title: 'Image test',
		sections: [
			{
				id: 'items',
				title: 'Items',
				blocks: [
					{
						type: 'table',
						id: 'by-team',
						columns: [
							{ key: 'team', label: 'Team' },
							{ key: 'open', label: 'Open' }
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
	};
	const report = await api(
		token,
		'POST',
		'/reports',
		JSON.stringify({ title: document.title, document }),
		'application/json'
	);
	await api(token, 'POST', `/data-sets?reportId=${report.id}`, 'team,open\nWeb,14\n', 'text/csv');
	await api(token, 'POST', `/reports/${report.id}/publish`);
	return report.id;
}

async function use(): Promise<{ token: string; id: string }> {
	const cookie = await signIn();
	const page = await submit('/settings?/create-token', { name: 'image test' }, cookie);
	const token = (await page.text()).match(/acta_pat_[\w-]+/)?.[0];
	if (!token) throw new Error('FAILED: no API token in the settings page');
	const id = await writeReport(token);
	const report = await api(token, 'GET', `/reports/${id}`);
	check('a report is written, filled and published', JSON.stringify(report).includes('Web'));
	return { token, id };
}

try {
	const hash = docker(
		...['run', '--rm', '--entrypoint', 'node', previous ?? image],
		...['scripts/hash-password.ts', password]
	);
	writeFileSync(
		envFile,
		[
			`SESSION_SECRET=${randomBytes(32).toString('hex')}`,
			`POSTGRES_PASSWORD=${randomBytes(16).toString('hex')}`,
			`AUTHOR_PASSWORD_HASH='${hash}'`,
			`PORT=${PORT}`,
			`ORIGIN=${base}`
		].join('\n')
	);

	await start(previous ?? image);
	const { token, id } = await use();
	if (previous) {
		const before = await api(token, 'GET', `/reports/${id}`);
		const files = () => compose('exec', '-T', 'app', 'find', '/data/uploads', '-type', 'f');
		const uploads = files();
		await start(image);
		console.log('--  upgraded');
		const after = await api(token, 'GET', `/reports/${id}`);
		check('the report is unchanged and the token still works', isDeepStrictEqual(after, before));
		check('the uploaded files are still there', uploads !== '' && files() === uploads);
		await use();
	}
} catch (error) {
	console.error(error instanceof Error ? error.message : error);
	console.error(compose('logs', '--tail', '40', 'app'));
	process.exitCode = 1;
} finally {
	compose('down', '--volumes', '--timeout', '5');
	rmSync(folder, { recursive: true });
}
