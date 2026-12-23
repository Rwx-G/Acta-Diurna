<script lang="ts">
	import type { SubmitFunction } from '$app/forms';
	import { enhanceForm } from '#lib/ui/enhance-form.ts';
	import Button from '#lib/ui/Button.svelte';
	import { dataSetLabel } from './data-set-label.ts';
	import type { Outline } from '#lib/server/ai/generate.ts';
	import type { PageData } from './$types';

	// UX Flow D - outline-first generation (story 5.4). The author requests an
	// outline (intent + optional skeleton + optional data set), reviews and edits
	// it inline, approves, then the draft fills. The panel is rendered ONLY when
	// AI is enabled (the parent hides it otherwise), so it never offers a
	// capability that would 503. Generation replaces the draft document, so it is
	// disabled on a published (read-only) report.
	interface Props {
		skeletons: PageData['skeletons'];
		dataSets: PageData['dataSets'];
		disabled: boolean;
		/** The fill replaces the document, so it asserts the version the editor holds. */
		expectedUpdatedAt: string;
		/** Cancels the submit while the editor still has edits to save. */
		bindingGuard: (cancel: () => void) => boolean;
		/** Called once the filled document is stored: the editor must reload it. */
		onFilled: () => Promise<void>;
		/** True while a fill runs, so the editor can refuse edits that would be lost. */
		filling?: boolean;
	}

	let {
		skeletons,
		dataSets,
		disabled,
		expectedUpdatedAt,
		bindingGuard,
		onFilled,
		filling = $bindable(false)
	}: Props = $props();

	let intent = $state('');
	let skeletonId = $state('');
	let dataSetId = $state('');

	// The outline under review, edited in place. null = no outline yet (request
	// stage). An edit invalidates the approval, because the hash the server minted
	// covers the unedited outline; approving the edited one mints a new hash
	// without another model call.
	let outline = $state<Outline | null>(null);
	let outlineHash = $state('');
	let requesting = $state(false);
	let message = $state<string | null>(null);
	let stage = $state<'request' | 'review' | 'done'>('request');

	const submitOutline: SubmitFunction = ({ cancel }) => {
		if (!intent.trim()) {
			cancel();
			message = 'Describe what the report should cover.';
			return;
		}
		requesting = true;
		message = null;
		return async ({ result }) => {
			requesting = false;
			if (result.type === 'success') {
				const payload = result.data as { generate?: { outline?: Outline; outlineHash?: string } };
				if (payload.generate?.outline && payload.generate.outlineHash) {
					outline = payload.generate.outline;
					outlineHash = payload.generate.outlineHash;
					stage = 'review';
				}
			} else if (result.type === 'failure') {
				const payload = result.data as { generate?: { message?: string } };
				message = payload.generate?.message ?? 'Outline generation failed.';
			} else if (result.type === 'error') {
				message = 'Outline generation failed: the server could not be reached.';
			}
		};
	};

	function onOutlineEdit(): void {
		outlineHash = '';
		message = null;
	}

	const submitApproval: SubmitFunction = ({ formData }) => {
		const approved = JSON.stringify(outline);
		formData.set('outline', approved);
		message = null;
		return async ({ result }) => {
			if (result.type === 'success') {
				const payload = result.data as { generate?: { outlineHash?: string } };
				// An edit made while the request was in flight is not covered by it.
				if (JSON.stringify(outline) === approved) outlineHash = payload.generate?.outlineHash ?? '';
			} else if (result.type === 'failure') {
				const payload = result.data as { generate?: { message?: string } };
				message = payload.generate?.message ?? 'The outline could not be approved.';
			} else if (result.type === 'error') {
				message = 'The outline could not be approved: the server could not be reached.';
			}
		};
	};

	const submitFill: SubmitFunction = ({ formData, cancel }) => {
		if (!outline || !outlineHash) {
			cancel();
			message = 'Approve the outline before generating content.';
			return;
		}
		if (!bindingGuard(cancel)) {
			message = 'Saving your latest edits - try again in a moment.';
			return;
		}
		formData.set('expectedUpdatedAt', expectedUpdatedAt);
		formData.set('outline', JSON.stringify(outline));
		formData.set('outlineHash', outlineHash);
		formData.set('skeletonId', skeletonId);
		formData.set('dataSetId', dataSetId);
		filling = true;
		message = null;
		return async ({ result }) => {
			if (result.type === 'success') await onFilled();
			filling = false;
			if (result.type === 'success') {
				stage = 'done';
				message = 'Report generated. The editor now shows the filled draft.';
			} else if (result.type === 'failure') {
				const payload = result.data as { generate?: { message?: string } };
				message = payload.generate?.message ?? 'Content generation failed.';
			} else if (result.type === 'error') {
				message = 'Content generation failed: the server could not be reached.';
			}
		};
	};

	function reset(): void {
		outline = null;
		outlineHash = '';
		stage = 'request';
		message = null;
	}
</script>

<section class="generate" aria-label="Generate with AI">
	<h2>Generate with AI</h2>

	{#if disabled}
		<p class="note">Generation is available on draft reports. Unpublish to regenerate.</p>
	{:else if stage === 'request'}
		<form method="POST" action="?/generate-outline" {@attach enhanceForm(submitOutline)}>
			<label class="field">
				<span>What should the report cover?</span>
				<textarea
					name="intent"
					rows="3"
					bind:value={intent}
					placeholder="e.g. A weekly operations review of incident counts and resolution times."
				></textarea>
			</label>

			<label class="field">
				<span>Skeleton (optional)</span>
				<select name="skeletonId" bind:value={skeletonId}>
					<option value="">No skeleton</option>
					{#each skeletons as skeleton (skeleton.id)}
						<option value={skeleton.id}>{skeleton.name}</option>
					{/each}
				</select>
			</label>

			<label class="field">
				<span>Data set (optional)</span>
				<select name="dataSetId" bind:value={dataSetId}>
					<option value="">No data set</option>
					{#each dataSets as dataSet (dataSet.id)}
						<option value={dataSet.id}>{dataSetLabel(dataSet)}</option>
					{/each}
				</select>
			</label>

			<Button type="submit" variant="primary" disabled={requesting}>
				{requesting ? 'Requesting outline...' : 'Request outline'}
			</Button>
		</form>
	{:else if stage === 'review' && outline}
		<p class="note">Review the proposed outline, edit any line, then approve to fill the draft.</p>

		<label class="field">
			<span>Report title</span>
			<input
				value={outline.title}
				oninput={(event) => {
					if (outline) outline.title = event.currentTarget.value;
					onOutlineEdit();
				}}
			/>
		</label>

		{#each outline.sections as section, sectionIndex (sectionIndex)}
			<div class="outline-section">
				<input
					class="section-title"
					value={section.title}
					aria-label="Section title"
					oninput={(event) => {
						section.title = event.currentTarget.value;
						onOutlineEdit();
					}}
				/>
				<ul>
					{#each section.blocks as block, blockIndex (blockIndex)}
						<li>
							<span class="block-type">{block.type}</span>
							<input
								value={block.intent}
								aria-label="Block intent"
								oninput={(event) => {
									block.intent = event.currentTarget.value;
									onOutlineEdit();
								}}
							/>
						</li>
					{/each}
				</ul>
			</div>
		{/each}

		<div class="actions">
			{#if outlineHash}
				<form method="POST" action="?/generate-fill" {@attach enhanceForm(submitFill)}>
					<Button type="submit" variant="primary" disabled={filling}>
						{filling ? 'Generating content...' : 'Approve outline & generate'}
					</Button>
				</form>
			{:else}
				<form method="POST" action="?/approve-outline" {@attach enhanceForm(submitApproval)}>
					<Button type="submit" variant="primary">Approve edited outline</Button>
				</form>
			{/if}
			<Button variant="secondary" onclick={reset} disabled={filling}>Start over</Button>
		</div>
	{:else if stage === 'done'}
		<p class="note">{message}</p>
		<Button variant="secondary" onclick={reset}>Generate again</Button>
	{/if}

	{#if filling}
		<p class="note" role="status">
			The report cannot be edited until the content arrives. This can take a minute.
		</p>
	{/if}

	{#if message && stage !== 'done'}
		<p class="problem" role="alert">{message}</p>
	{/if}
</section>

<style>
	.generate {
		margin-top: var(--space-6);
		padding: var(--space-4);
		border: 1px solid var(--color-ink-12);
		border-radius: var(--radius-sm);
		background: var(--color-surface);
	}

	h2 {
		margin: 0 0 var(--space-3);
		font-size: var(--text-lg);
	}

	.field {
		display: block;
		margin-bottom: var(--space-3);
	}

	.field span {
		display: block;
		margin-bottom: var(--space-1);
		font-size: var(--text-sm);
		color: var(--color-ink-65);
	}

	textarea,
	select,
	input {
		box-sizing: border-box;
		width: 100%;
		padding: var(--space-2) var(--space-3);
		font: inherit;
		color: inherit;
		background: var(--color-stone);
		border: 1px solid var(--color-ink-25);
		border-radius: var(--radius-sm);
	}

	.outline-section {
		margin-bottom: var(--space-3);
		padding: var(--space-3);
		border: 1px solid var(--color-ink-12);
		border-radius: var(--radius-sm);
	}

	.section-title {
		font-weight: 600;
	}

	ul {
		margin: var(--space-2) 0 0;
		padding-left: var(--space-4);
	}

	li {
		display: flex;
		align-items: center;
		gap: var(--space-2);
		margin-bottom: var(--space-2);
	}

	.block-type {
		flex: none;
		padding: 0 var(--space-2);
		font-size: var(--text-sm);
		font-weight: 600;
		color: var(--color-purple);
		text-transform: uppercase;
	}

	.actions {
		display: flex;
		gap: var(--space-3);
		align-items: center;
	}

	.note {
		margin: 0 0 var(--space-3);
		color: var(--color-ink-65);
		font-size: var(--text-sm);
	}

	.problem {
		margin-top: var(--space-3);
		padding: var(--space-3) var(--space-4);
		color: var(--color-danger);
		background: var(--color-danger-08);
		border-radius: var(--radius-sm);
	}
</style>
