import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { envSchema, parseEnv } from './env';

// Every variable the app validates must be settable by an operator: passed to the
// container by docker-compose.yml and documented in the template. A variable
// missing from compose is silently ignored, which reads as a broken feature.
const compose = readFileSync('docker-compose.yml', 'utf8');
const template = readFileSync('.env.example', 'utf8');
const appService = compose.slice(compose.indexOf('  app:'), compose.indexOf('\n  db:'));
// The container always listens on 3000; PORT selects the published host port.
const COMPOSE_EXEMPT = new Set(['PORT']);
const variables = Object.keys(envSchema.shape);

function templateValues(): Record<string, string> {
	return Object.fromEntries(
		[...template.matchAll(/^([A-Z_]+)=(.*)$/gm)].map(([, name, value]) => [
			name,
			value.replace(/^'(.*)'$/, '$1')
		])
	);
}

describe('operator-facing configuration surfaces', () => {
	it.each(variables.filter((name) => !COMPOSE_EXEMPT.has(name)))(
		'docker-compose.yml passes %s to the app',
		(name) => {
			expect(appService).toMatch(new RegExp(`^ {6}${name}: `, 'm'));
		}
	);

	it.each(variables)('the template documents %s', (name) => {
		expect(template).toMatch(new RegExp(`^(# )?${name}=`, 'm'));
	});

	it('the template boots in single-author mode once the password hash is set', () => {
		const env = parseEnv({
			...templateValues(),
			NODE_ENV: 'production',
			DATABASE_URL: 'postgresql://acta:x@db:5432/acta_diurna',
			AUTHOR_PASSWORD_HASH: '$argon2id$v=19$m=65536,t=3,p=4$c2FsdHNhbHQ$aGFzaGhhc2g'
		});
		expect(env.SMTP_HOST).toBeUndefined();
	});
});
