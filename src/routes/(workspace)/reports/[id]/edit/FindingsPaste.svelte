<script lang="ts">
	import { MAX_FINDINGS, type ComparisonMatrixBlock } from '#lib/schema/index.ts';
	import Button from '#lib/ui/Button.svelte';
	import { findingColumns, parsePastedFindings } from './findings-paste';

	type Entries = Parameters<typeof parsePastedFindings>[1];

	interface Props {
		block: ComparisonMatrixBlock;
		severityEntries: Entries;
		sourceEntries: Entries;
		onEdit: () => void;
	}

	let { block = $bindable(), severityEntries, sourceEntries, onEdit }: Props = $props();

	const MAX_SHOWN_ERRORS = 8;
	const uid = $props.id();
	let text = $state('');
	let errors = $state<string[]>([]);
	let added = $state(0);

	// The empty finding a new matrix starts with is a placeholder: a paste replaces it.
	function isPlaceholder(finding: ComparisonMatrixBlock['findings'][number]): boolean {
		return finding.category === '' && finding.label === '' && finding.severity === '';
	}

	function addFindings(): void {
		added = 0;
		const parsed = parsePastedFindings(text, severityEntries, sourceEntries);
		const kept = block.findings.filter((finding) => !isPlaceholder(finding));
		errors =
			kept.length + parsed.findings.length > MAX_FINDINGS
				? [`Too many findings: ${MAX_FINDINGS} maximum in the block.`]
				: parsed.errors;
		if (errors.length > 0) return;
		block.findings = [...kept, ...parsed.findings];
		added = parsed.findings.length;
		text = '';
		onEdit();
	}
</script>

<details class="paste">
	<summary>Paste findings from a spreadsheet</summary>
	{#if severityEntries.length === 0}
		<p class="hint">Pick a severity scale first.</p>
	{:else}
		<p class="hint" id="{uid}-hint">
			Copy the cells with their header row. Columns: {findingColumns(sourceEntries).join(', ')}.
			Category, Label and Severity are required.
			{#if sourceEntries.length > 0}
				A source cell reads Found, Missed or Not covered, with an optional note after a colon.
			{/if}
		</p>
		<textarea
			rows="5"
			bind:value={text}
			aria-label="Findings to paste"
			aria-describedby="{uid}-hint"
		></textarea>
		<Button onclick={addFindings} disabled={text.trim() === ''}>Add pasted findings</Button>
		{#if errors.length > 0}
			<div class="errors" role="alert">
				<p>Nothing was added. Fix these and try again:</p>
				<ul>
					{#each errors.slice(0, MAX_SHOWN_ERRORS) as error, index (index)}<li>{error}</li>{/each}
					{#if errors.length > MAX_SHOWN_ERRORS}
						<li>and {errors.length - MAX_SHOWN_ERRORS} more.</li>
					{/if}
				</ul>
			</div>
		{/if}
	{/if}
	<p class="hint" role="status">
		{#if added > 0}{added} {added === 1 ? 'finding' : 'findings'} added.{/if}
	</p>
</details>

<style>
	.paste {
		margin-top: var(--space-4);
	}

	summary {
		font-size: var(--text-sm);
		font-weight: 600;
		cursor: pointer;
	}

	.hint {
		margin: var(--space-2) 0;
		font-size: var(--text-sm);
		color: var(--color-ink-65);
	}

	textarea {
		display: block;
		width: 100%;
		margin-bottom: var(--space-2);
		padding: var(--space-2) var(--space-3);
		font: inherit;
		background: var(--color-surface);
		border: 1px solid var(--color-ink-25);
		border-radius: var(--radius-sm);
	}

	.errors {
		margin-top: var(--space-2);
		font-size: var(--text-sm);
		color: var(--color-danger);
	}
</style>
