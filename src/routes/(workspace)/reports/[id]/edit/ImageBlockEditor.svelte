<script lang="ts">
	import type { ImageBlock } from '#lib/schema/index.ts';

	interface Props {
		block: ImageBlock;
		onEdit: () => void;
	}

	let { block = $bindable(), onEdit }: Props = $props();

	let uploading = $state(false);
	let uploadedName = $state('');
	let uploadError = $state('');

	async function upload(input: HTMLInputElement): Promise<void> {
		const file = input.files?.[0];
		if (!file) return;
		uploading = true;
		uploadedName = '';
		uploadError = '';
		try {
			const response = await fetch('/assets', {
				method: 'POST',
				headers: {
					'content-type': file.type || 'application/octet-stream',
					'x-filename': encodeURIComponent(file.name)
				},
				body: file
			});
			if (response.redirected) {
				uploadError = 'Your session has expired. Sign in again, then retry.';
				return;
			}
			const result = await response.json();
			if (!response.ok) {
				uploadError = result.detail ?? result.title;
				return;
			}
			block.assetId = result.asset.id;
			uploadedName = file.name;
			onEdit();
		} catch {
			uploadError = 'The upload failed. Check your connection and try again.';
		} finally {
			uploading = false;
			input.value = '';
		}
	}
</script>

<label class="field-label" for={`image-file-${block.id}`}>Image file</label>
<input
	id={`image-file-${block.id}`}
	type="file"
	accept="image/png,image/jpeg,image/gif,image/webp"
	disabled={uploading}
	aria-describedby={`image-file-note-${block.id}`}
	onchange={(event) => void upload(event.currentTarget)}
/>
<p id={`image-file-note-${block.id}`} class="note" role="status">
	{#if uploading}Uploading...{:else if uploadedName}{uploadedName} uploaded.{:else}PNG, JPEG, GIF or
		WebP, 10 MB maximum.{/if}
</p>
{#if uploadError}
	<p class="problem" role="alert">{uploadError}</p>
{/if}
<label class="field-label" for={`image-asset-${block.id}`}>Asset reference</label>
<input
	id={`image-asset-${block.id}`}
	value={block.assetId}
	placeholder="Filled in by the upload"
	aria-describedby={`image-asset-note-${block.id}`}
	oninput={(event) => {
		block.assetId = event.currentTarget.value;
		onEdit();
	}}
/>
<p id={`image-asset-note-${block.id}`} class="note">
	Paste the reference of an image you already uploaded to reuse it.
</p>
<label class="field-label" for={`image-alt-${block.id}`}>Alt text (required)</label>
<input
	id={`image-alt-${block.id}`}
	value={block.alt}
	oninput={(event) => {
		block.alt = event.currentTarget.value;
		onEdit();
	}}
/>
<label class="field-label" for={`image-caption-${block.id}`}>Caption (optional)</label>
<input
	id={`image-caption-${block.id}`}
	value={block.caption ?? ''}
	oninput={(event) => {
		const value = event.currentTarget.value;
		if (value === '') delete block.caption;
		else block.caption = value;
		onEdit();
	}}
/>

<style>
	/* `.field-label` and the input base reset live in the workspace-scoped
	   form-fields.css (under `.block-card`); only the full-width override remains. */
	input {
		display: block;
		width: 100%;
	}

	.problem {
		margin: var(--space-2) 0 0;
		color: var(--color-danger);
	}

	.note {
		margin: var(--space-2) 0 0;
		font-size: var(--text-sm);
		color: var(--color-ink-65);
	}
</style>
