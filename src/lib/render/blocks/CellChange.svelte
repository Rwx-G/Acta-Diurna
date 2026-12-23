<script lang="ts">
	import type { BindingDelta } from '#lib/schema/index.ts';
	import { DIRECTION_GLYPH, DIRECTION_WORD } from './direction.ts';
	import { formatDelta } from './KpiDelta.svelte';

	// The change of one table cell against the previous issue. The table says once, under
	// itself, what the changes compare with, so the cell carries only the movement. It takes
	// no colour: whether more is better depends on what is counted, which nobody told us.
	let { delta }: { delta: BindingDelta } = $props();
</script>

<span class="cell-change {delta.direction}">
	<span class="glyph" aria-hidden="true">{DIRECTION_GLYPH[delta.direction]}</span>
	{#if delta.direction === 'flat'}
		{DIRECTION_WORD.flat}
	{:else}
		<span class="sr-only">{DIRECTION_WORD[delta.direction]}</span>
		{formatDelta(delta)}
	{/if}
</span>

<style>
	.cell-change {
		display: block;
		font-size: var(--text-xs);
		font-weight: 600;
		white-space: nowrap;
		color: var(--report-text-muted);
	}

	.sr-only {
		position: absolute;
		width: 1px;
		height: 1px;
		padding: 0;
		margin: -1px;
		overflow: hidden;
		clip: rect(0, 0, 0, 0);
		white-space: nowrap;
		border: 0;
	}
</style>
