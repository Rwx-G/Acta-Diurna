<script lang="ts">
	import type { SubmitFunction } from '$app/forms';
	import { enhanceForm } from '#lib/ui/enhance-form.ts';
	import type { BindingSummary as Summary, BlockDiagnostic } from '#lib/server/ingestion/index.ts';
	import type { DocumentV1 } from '#lib/schema/index.ts';
	import Button from '#lib/ui/Button.svelte';
	import BindingChip from '#lib/ui/BindingChip.svelte';
	import BindingSummaryView from '#lib/ui/BindingSummary.svelte';
	import DiagnosticPanel from '#lib/ui/DiagnosticPanel.svelte';
	import RemapForm from './RemapForm.svelte';
	import { dataSetLabel } from './data-set-label.ts';
	import { withoutDrift } from './editor-state';
	import type { BindingGuard, RebindActionResult, RemapActionResult } from './editor-types';
	import type { PageData } from './$types';

	// The refill (UX Flow B), story 2.5: pick a fresh data set, rebind every
	// matching bound block in one action (FR14), glance at the all-green summary,
	// and remap any drift in place (FR15). Diagnostics come back from the rebind
	// action; the chips and panels drive off them. Workspace-only and outside the
	// reader closure (lib/ui chips never enter the render tier).
	//
	// Epic 10.5: the rebind / remap results are reported UP to the editor (onRebound
	// / onRemapped) so it reseeds its working copy and advances the concurrency token
	// (reconcileBinding), instead of an refreshAll that would clobber in-flight
	// edits and leave the token stale - the same reconciliation BlockBinder uses.
	type DataSet = PageData['dataSets'][number];

	interface Props {
		dataSets: DataSet[];
		disabled: boolean;
		onRebound: (
			savedAt: string,
			document: DocumentV1,
			diagnostics: BlockDiagnostic[],
			dataSetId: string
		) => void;
		onRemapped: (savedAt: string, document: DocumentV1, blockId: string, field: string) => void;
		/**
		 * The editor's dirty/saving guard (Epic 10.5): a rebind / remap reseeds the
		 * working copy from the server document, so it must not run while unsaved edits
		 * are in flight or it would overwrite them. Returns false (and cancels) to block.
		 */
		bindingGuard: BindingGuard;
	}

	let { dataSets, disabled, onRebound, onRemapped, bindingGuard }: Props = $props();

	// svelte-ignore state_referenced_locally
	let dataSetId = $state(dataSets[0]?.id ?? '');
	let rebinding = $state(false);
	let diagnostics = $state<BlockDiagnostic[]>([]);
	let summary = $state<Summary | null>(null);
	let rebound = $state<string[]>([]);
	let message = $state<string | null>(null);
	let messageVariant = $state<'ok' | 'error'>('ok');
	let openBlockId = $state<string | null>(null);

	const selectedDataSet = $derived(dataSets.find((set) => set.id === dataSetId));
	const availableFields = $derived(selectedDataSet?.fields.map((field) => field.name) ?? []);
	const driftedDiagnostics = $derived(diagnostics.filter((d) => d.state !== 'bound'));

	const submitRebind: SubmitFunction = ({ formData, cancel }) => {
		// Block the rebind while the editor has unsaved edits in flight (the DATA-LOSS
		// guard): a rebind reseed would overwrite them. Let the autosave land, then retry.
		if (!bindingGuard(cancel)) return;
		formData.set('dataSetId', dataSetId);
		rebinding = true;
		message = null;
		return async ({ result }) => {
			rebinding = false;
			if (result.type === 'success') {
				const payload = result.data as Partial<RebindActionResult>;
				diagnostics = payload.diagnostics ?? [];
				summary = payload.summary ?? null;
				rebound = payload.rebound ?? [];
				message =
					summary && summary.total === 0
						? 'No bound blocks to refill.'
						: summary && summary.allGreen
							? `Rebound ${rebound.length} block(s) - all green.`
							: `Rebound ${rebound.length} block(s); some bindings need a remap.`;
				messageVariant = 'ok';
				if (payload.reboundAt && payload.document) {
					onRebound(payload.reboundAt, payload.document, diagnostics, dataSetId);
				}
			} else if (result.type === 'failure') {
				const payload = result.data as { message?: string } | undefined;
				message = payload?.message ?? 'Rebind failed.';
				messageVariant = 'error';
			} else if (result.type === 'error') {
				message = 'Rebind failed: the server could not be reached.';
				messageVariant = 'error';
			}
		};
	};

	const submitRemap: SubmitFunction = ({ formData, cancel }) => {
		// Block the remap while the editor has unsaved edits in flight (the DATA-LOSS
		// guard): a remap reseed would overwrite them. Let the autosave land, then retry.
		if (!bindingGuard(cancel)) return;
		const blockId = String(formData.get('blockId') ?? '');
		const field = String(formData.get('expectedField') ?? '');
		return async ({ result }) => {
			if (result.type === 'success') {
				// The panel holds its own diagnostics; the editor updates the block-level ones.
				diagnostics = withoutDrift(diagnostics, blockId, field);
				const missing = diagnostics.find((d) => d.blockId === blockId)?.drifts.length ?? 0;
				message =
					missing > 0
						? `Field remapped. ${missing} more to remap before the block refills.`
						: 'Field remapped and block refilled.';
				messageVariant = 'ok';
				if (missing === 0) openBlockId = null;
				const payload = result.data as Partial<RemapActionResult> | undefined;
				if (payload?.remappedAt && payload.document) {
					onRemapped(payload.remappedAt, payload.document, blockId, field);
				}
			} else if (result.type === 'failure') {
				const payload = result.data as { message?: string } | undefined;
				message = payload?.message ?? 'Remap failed.';
				messageVariant = 'error';
			} else if (result.type === 'error') {
				message = 'Remap failed: the server could not be reached.';
				messageVariant = 'error';
			}
		};
	};
</script>

<section class="refill" aria-label="Refill data">
	<div class="head">
		<h2>Refill</h2>

		{#if summary}
			<BindingSummaryView {summary} />
		{/if}
	</div>

	{#if dataSets.length === 0}
		<p class="hint">
			No data sets uploaded yet. Upload a fresh CSV or JSON export from Data sets, then rebind here.
		</p>
	{:else}
		<form method="POST" action="?/rebind" {@attach enhanceForm(submitRebind)}>
			<fieldset disabled={disabled || rebinding}>
				<label>
					Fresh data set
					<select bind:value={dataSetId}>
						{#each dataSets as set (set.id)}
							<option value={set.id}>{dataSetLabel(set)}</option>
						{/each}
					</select>
				</label>
				<Button type="submit" variant="primary" disabled={disabled || rebinding}>
					{rebinding ? 'Rebinding...' : 'Rebind from this data set'}
				</Button>
			</fieldset>
		</form>

		{#if diagnostics.length > 0}
			<ul class="chips" aria-label="Block binding states">
				{#each diagnostics as diagnostic (diagnostic.blockId)}
					<li>
						<span class="chip-label">{diagnostic.label}</span>
						{#if diagnostic.state === 'bound'}
							<BindingChip state="bound" />
						{:else}
							<BindingChip
								state={diagnostic.state}
								count={diagnostic.drifts.length}
								pressed={openBlockId === diagnostic.blockId}
								onclick={() =>
									(openBlockId = openBlockId === diagnostic.blockId ? null : diagnostic.blockId)}
							/>
						{/if}
					</li>
				{/each}
			</ul>
		{/if}

		{#each driftedDiagnostics as diagnostic (diagnostic.blockId)}
			{#if openBlockId === diagnostic.blockId}
				<DiagnosticPanel {diagnostic} available={availableFields}>
					{#snippet remap(expectedField: string, suggested: string | null)}
						<RemapForm
							blockId={diagnostic.blockId}
							{dataSetId}
							{expectedField}
							{suggested}
							fields={availableFields}
							{disabled}
							submit={submitRemap}
						/>
					{/snippet}
				</DiagnosticPanel>
			{/if}
		{/each}
	{/if}

	{#if message}
		<p class="message {messageVariant}" role="status">{message}</p>
	{/if}
</section>

<style>
	.refill {
		margin-top: var(--space-6);
		padding: var(--space-4);
		border: 1px solid var(--color-ink-12);
		border-radius: var(--radius-sm);
	}

	.head {
		display: flex;
		align-items: center;
		justify-content: space-between;
		gap: var(--space-4);
		margin-bottom: var(--space-3);
	}

	h2 {
		margin: 0;
		font-size: var(--text-md);
	}

	.hint {
		color: var(--color-ink-65);
	}

	fieldset {
		display: grid;
		gap: var(--space-3);
		margin: 0;
		padding: 0;
		border: 0;
	}

	label {
		display: grid;
		gap: var(--space-1);
		font-size: var(--text-sm);
		font-weight: 600;
	}

	select {
		font: inherit;
		padding: var(--space-1) var(--space-2);
		border: 1px solid var(--color-ink-25);
		border-radius: var(--radius-sm);
	}

	.chips {
		display: grid;
		gap: var(--space-2);
		margin: var(--space-4) 0 0;
		padding: 0;
		list-style: none;
	}

	.chips li {
		display: flex;
		align-items: center;
		gap: var(--space-3);
	}

	.chip-label {
		font-size: var(--text-sm);
		color: var(--color-ink-65);
	}

	.message {
		margin-top: var(--space-3);
		padding: var(--space-3) var(--space-4);
		border-radius: var(--radius-sm);
	}

	.message.ok {
		background: var(--color-purple-08);
	}

	.message.error {
		color: var(--color-danger);
		background: var(--color-danger-08);
	}
</style>
