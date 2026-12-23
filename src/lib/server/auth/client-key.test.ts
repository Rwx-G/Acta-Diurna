import { describe, expect, it } from 'vitest';
import { clientKey } from './client-key';

describe('clientKey', () => {
	it('keeps an IPv4 address whole, also when it arrives IPv6-mapped', () => {
		expect(clientKey('192.0.2.10')).toBe('192.0.2.10');
		expect(clientKey('::ffff:192.0.2.10')).toBe('192.0.2.10');
	});

	it.each([
		['2001:db8:1:2:aaaa::1', '2001:db8:1:2::/64'],
		['2001:0db8:0001:0002:0:0:0:9', '2001:db8:1:2::/64'],
		['2001:db8::1', '2001:db8:0:0::/64'],
		['::1', '0:0:0:0::/64'],
		['fe80::1%eth0', 'fe80:0:0:0::/64']
	])('groups %s by its /64', (address, key) => {
		expect(clientKey(address)).toBe(key);
	});

	it('returns anything that is not an address unchanged', () => {
		expect(clientKey('unknown')).toBe('unknown');
	});
});
