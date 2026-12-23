import { describe, expect, it } from 'vitest';
import { sniffImageType } from './sniff.ts';

const encode = (text: string) => new TextEncoder().encode(text);

describe('sniffImageType', () => {
	it.each([
		['image/png', new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0])],
		['image/jpeg', new Uint8Array([0xff, 0xd8, 0xff, 0xe0])],
		['image/gif', encode('GIF89a...')],
		['image/webp', encode('RIFF\0\0\0\0WEBPVP8 ')]
	])('recognizes %s', (expected, bytes) => {
		expect(sniffImageType(bytes)).toBe(expected);
	});

	it.each([
		['an SVG', encode('<svg xmlns="http://www.w3.org/2000/svg"><script/></svg>')],
		['HTML', encode('<!doctype html><script>1</script>')],
		['another RIFF container', encode('RIFF\0\0\0\0WAVEfmt ')],
		['a truncated PNG signature', new Uint8Array([0x89, 0x50])],
		['nothing', new Uint8Array()]
	])('refuses %s', (_label, bytes) => {
		expect(sniffImageType(bytes)).toBeNull();
	});
});
