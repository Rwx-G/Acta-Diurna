<script lang="ts">
	import { page } from '$app/state';
	import PageHeader from '#lib/ui/PageHeader.svelte';
	import EmptyState from '#lib/ui/EmptyState.svelte';
	import SeriesDiffView from './SeriesDiffView.svelte';
	import type { PageProps } from './$types';

	// The workspace "what changed since last issue" view (Story 9.3): the author
	// payoff of the series diff engine. Owner-scoped behind the workspace guard, it
	// renders the SeriesDiff the loader resolved - either the per-section changelog
	// or a neutral state. Desktop workspace surface (the mobile e2e project skips
	// workspace specs).
	let { data }: PageProps = $props();
</script>

<svelte:head>
	<title>{data.title} - What changed</title>
	<meta name="robots" content="noindex, nofollow" />
</svelte:head>

<PageHeader
	reportId={page.params.id}
	title="What changed since the last issue"
	lede={`${data.title}, compared block by block with the issue before it. Only you see this page.`}
/>

{#if data.state === 'not-published'}
	<EmptyState
		title="Publish to compare"
		description={`The "what changed" view diffs two published editions. Publish ${data.title} first, then open this view to see how it differs from the previous issue.`}
	/>
{:else}
	<SeriesDiffView diff={data.diff} baseline={data.baseline} />
{/if}
