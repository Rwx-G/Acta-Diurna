import { describe, expect, it } from 'vitest';
import { render } from 'vitest-browser-svelte';
import type { ImageBlock as ImageBlockType } from '#lib/schema/index.ts';
import ImageBlock from './ImageBlock.svelte';

const ASSET_ID = '11111111-2222-3333-4444-555555555555';
const PIXEL = 'data:image/gif;base64,R0lGODlhAQABAIAAAAAAAP///yH5BAEAAAAALAAAAAABAAEAAAIBRAA7?';

function block(overrides: Partial<ImageBlockType> = {}): ImageBlockType {
	return {
		type: 'image',
		id: 'diagram',
		assetId: ASSET_ID,
		alt: 'Network topology diagram',
		...overrides
	};
}

describe('ImageBlock render', () => {
	it('loads the asset from the realm it is given, with the alt text', async () => {
		const { container } = await render(ImageBlock, { block: block(), assetBase: PIXEL });
		const image = container.querySelector('img');
		expect(image?.getAttribute('src')).toBe(`${PIXEL}/${ASSET_ID}`);
		expect(image?.alt).toBe('Network topology diagram');
	});

	it('falls back to a labelled frame when the image cannot load', async () => {
		const { getByRole, container } = await render(ImageBlock, {
			block: block(),
			assetBase: 'data:image/png;base64,broken'
		});
		await expect.element(getByRole('img', { name: 'Network topology diagram' })).toBeVisible();
		await expect.poll(() => container.textContent).toContain('Image unavailable');
		expect(container.querySelector('img')).toBeNull();
	});

	it('renders no caption when none is provided', async () => {
		const { container } = await render(ImageBlock, { block: block(), assetBase: PIXEL });
		expect(container.querySelector('figcaption')).toBeNull();
	});

	it('escapes HTML-looking alt and caption instead of rendering them (XSS rule)', async () => {
		const { container } = await render(ImageBlock, {
			block: block({ alt: '<script>alert(1)</script>', caption: '<b>caption</b>' }),
			assetBase: PIXEL
		});
		expect(container.querySelector('script')).toBeNull();
		expect(container.querySelector('figcaption b')).toBeNull();
		expect(container.querySelector('img')?.alt).toBe('<script>alert(1)</script>');
		expect(container.textContent).toContain('<b>caption</b>');
	});
});
