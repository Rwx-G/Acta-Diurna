<script lang="ts">
	import type { Snippet } from 'svelte';
	import { resolve } from '$app/paths';

	// One header treatment for every workspace content page (Reports, Skeletons,
	// Data sets, Settings): a title, an optional one-line lede, and an optional
	// right-aligned action. Bounded to the shared content column so every page
	// sits in the same centered measure instead of each reinventing its width
	// and heading size.
	interface Props {
		title: string;
		lede?: string;
		action?: Snippet;
		/** The report whose editor the page belongs to, linked above the title. */
		reportId?: string;
	}

	let { title, lede, action, reportId }: Props = $props();
</script>

<header class="page-header">
	<div class="titles">
		{#if reportId}
			<a href={resolve('/(workspace)/reports/[id]/edit', { id: reportId })} class="back">
				&larr; Back to editor
			</a>
		{/if}
		<h1>{title}</h1>
		{#if lede}
			<p class="lede">{lede}</p>
		{/if}
	</div>
	{#if action}
		<div class="action">{@render action()}</div>
	{/if}
</header>

<style>
	.page-header {
		display: flex;
		align-items: flex-start;
		justify-content: space-between;
		gap: var(--space-5);
		max-width: var(--content-width);
		margin: 0 auto var(--space-6);
	}

	.titles {
		min-width: 0;
	}

	.back {
		display: inline-block;
		margin-bottom: var(--space-2);
		color: var(--color-ink-65);
		font-size: var(--text-sm);
		text-decoration: none;
	}

	.back:hover {
		color: var(--color-purple);
	}

	h1 {
		margin: 0;
		overflow-wrap: anywhere;
		font-size: var(--text-2xl);
		font-weight: 600;
		line-height: var(--leading-tight);
	}

	.lede {
		margin: var(--space-2) 0 0;
		max-width: 70ch;
		color: var(--color-ink-65);
	}

	.action {
		flex-shrink: 0;
	}
</style>
