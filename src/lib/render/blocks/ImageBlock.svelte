<script lang="ts">
	import type { ImageBlock } from '#lib/schema/index.ts';

	// Images reference an uploaded asset by id; remote URLs are impossible by
	// schema (CSP, no phone-home). `assetBase` is the realm the bytes load from:
	// the workspace by default, the share for a reader.
	let { block, assetBase = '/assets' }: { block: ImageBlock; assetBase?: string } = $props();

	const src = $derived(`${assetBase}/${block.assetId.toLowerCase()}`);
	let failedSrc = $state<string>();

	// An attachment instead of `onerror`: Svelte server-renders that one as an inline
	// handler, which the CSP blocks. `complete` covers a failure before hydration.
	function watchFailure(url: string) {
		return (image: HTMLImageElement) => {
			const fail = () => (failedSrc = url);
			if (image.complete && image.naturalWidth === 0) fail();
			image.addEventListener('error', fail);
			return () => image.removeEventListener('error', fail);
		};
	}
</script>

<figure class="image-block">
	{#if failedSrc === src}
		<div class="frame" role="img" aria-label={block.alt}>
			<svg class="frame-icon" viewBox="0 0 24 24" aria-hidden="true">
				<path
					fill="currentColor"
					d="M5 3h14a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2Zm0 2v9.5l3.5-3.5 3 3L16 9l3 3.5V5H5Zm4 3a1.5 1.5 0 1 0 0 3 1.5 1.5 0 0 0 0-3Z"
				/>
			</svg>
			<p class="frame-note">Image unavailable</p>
		</div>
	{:else}
		<img {src} alt={block.alt} decoding="async" {@attach watchFailure(src)} />
	{/if}
	{#if block.caption}
		<figcaption>{block.caption}</figcaption>
	{/if}
</figure>

<style>
	.image-block {
		margin: 0;
	}

	img {
		display: block;
		max-width: 100%;
		height: auto;
		margin-inline: auto;
		border-radius: var(--radius-md);
	}

	.frame {
		display: flex;
		flex-direction: column;
		align-items: center;
		justify-content: center;
		gap: var(--space-2);
		aspect-ratio: 16 / 9;
		padding: var(--space-5);
		color: var(--report-text-muted);
		background: color-mix(in srgb, var(--report-text) 3%, var(--report-surface));
		border: 1px dashed var(--report-rule-strong);
		border-radius: var(--radius-md);
	}

	.frame-icon {
		width: 40px;
		height: 40px;
		opacity: 0.7;
	}

	.frame-note {
		margin: 0;
		font-family: var(--font-sans);
		font-size: var(--text-sm);
		font-weight: 500;
	}

	figcaption {
		margin-top: var(--space-3);
		font-family: var(--font-sans);
		font-size: var(--text-sm);
		font-style: italic;
		color: var(--report-text-muted);
		text-align: center;
	}
</style>
