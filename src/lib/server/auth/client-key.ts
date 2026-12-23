import { isIP } from 'node:net';

/**
 * The per-client part of a limiter key. An IPv6 customer is routinely given a whole
 * /64, so keying on the full address would hand one machine 2^64 separate buckets.
 */
export function clientKey(address: string): string {
	if (isIP(address) !== 6) return address;
	const mapped = /^::ffff:(\d+\.\d+\.\d+\.\d+)$/i.exec(address);
	if (mapped) return mapped[1];
	const [head, tail] = address.split('%')[0].split('::');
	const groups = head === '' ? [] : head.split(':');
	if (tail !== undefined) {
		const tailLength = tail === '' ? 0 : tail.split(':').length;
		while (groups.length < 8 - tailLength) groups.push('0');
	}
	const prefix = groups.slice(0, 4).map((group) => parseInt(group, 16).toString(16));
	return `${prefix.join(':')}::/64`;
}
