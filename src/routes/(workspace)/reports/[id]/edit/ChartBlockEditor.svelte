<script lang="ts">
	import type { ChartBlock, ChartKind } from '#lib/schema/index.ts';
	import Button from '#lib/ui/Button.svelte';
	import UiIcon from '#lib/ui/UiIcon.svelte';
	import BindingEditor from './BindingEditor.svelte';
	import { moveItem } from './editor-state';

	interface Props {
		block: ChartBlock;
		onEdit: () => void;
	}

	let { block = $bindable(), onEdit }: Props = $props();

	const CHART_KINDS: ChartKind[] = ['line', 'bar', 'area', 'pie'];

	// The optional label fields the chart schema carries. An optional field is
	// OMITTED when blank (never stored as an empty string the schema's `.min(1)`
	// would then reject), so clearing the input deletes the field.
	type ChartLabelField = 'xAxisLabel' | 'yAxisLabel' | 'legendLabel';

	function setLabel(field: ChartLabelField, value: string): void {
		if (value === '') delete block[field];
		else block[field] = value;
	}
</script>

<label class="field-label" for={`chart-kind-${block.id}`}>Kind</label>
<select
	id={`chart-kind-${block.id}`}
	value={block.kind}
	onchange={(event) => {
		block.kind = event.currentTarget.value as ChartKind;
		onEdit();
	}}
>
	{#each CHART_KINDS as kind (kind)}
		<option value={kind}>{kind}</option>
	{/each}
</select>

<label class="field-label" for={`chart-x-axis-${block.id}`}>X-axis label (optional)</label>
<input
	id={`chart-x-axis-${block.id}`}
	class="label-field"
	value={block.xAxisLabel ?? ''}
	oninput={(event) => {
		setLabel('xAxisLabel', event.currentTarget.value);
		onEdit();
	}}
/>
<label class="field-label" for={`chart-y-axis-${block.id}`}>Y-axis label (optional)</label>
<input
	id={`chart-y-axis-${block.id}`}
	class="label-field"
	value={block.yAxisLabel ?? ''}
	oninput={(event) => {
		setLabel('yAxisLabel', event.currentTarget.value);
		onEdit();
	}}
/>
<label class="field-label" for={`chart-legend-${block.id}`}>Legend label (optional)</label>
<input
	id={`chart-legend-${block.id}`}
	class="label-field"
	value={block.legendLabel ?? ''}
	oninput={(event) => {
		setLabel('legendLabel', event.currentTarget.value);
		onEdit();
	}}
/>

{#each block.series ?? [] as series, seriesIndex (seriesIndex)}
	<div class="series">
		<div class="field-row">
			<input
				value={series.name}
				placeholder="Series name"
				oninput={(event) => {
					series.name = event.currentTarget.value;
					onEdit();
				}}
				aria-label={`Series ${seriesIndex + 1} name`}
			/>
			<Button
				class="row-control"
				variant="icon"
				onclick={() => {
					moveItem(block.series!, seriesIndex, -1);
					onEdit();
				}}
				disabled={seriesIndex === 0}
			>
				<span class="sr-only">{`Move series ${seriesIndex + 1} up`}</span>
				<UiIcon name="chevron-up" />
			</Button>
			<Button
				class="row-control"
				variant="icon"
				onclick={() => {
					moveItem(block.series!, seriesIndex, 1);
					onEdit();
				}}
				disabled={seriesIndex === (block.series?.length ?? 0) - 1}
			>
				<span class="sr-only">{`Move series ${seriesIndex + 1} down`}</span>
				<UiIcon name="chevron-down" />
			</Button>
			<Button
				class="row-control"
				variant="icon-danger"
				onclick={() => {
					block.series!.splice(seriesIndex, 1);
					if (block.series!.length === 0) delete block.series;
					onEdit();
				}}
			>
				<span class="sr-only">{`Remove series ${seriesIndex + 1}`}</span>
				<UiIcon name="x" />
			</Button>
		</div>
		{#each series.points as point, pointIndex (pointIndex)}
			<div class="field-row">
				<input
					value={String(point.x)}
					placeholder="x"
					oninput={(event) => {
						point.x = event.currentTarget.value;
						onEdit();
					}}
					aria-label={`Series ${seriesIndex + 1} point ${pointIndex + 1} x`}
				/>
				<input
					type="number"
					value={point.y}
					oninput={(event) => {
						const value = event.currentTarget.valueAsNumber;
						// A blank or non-numeric input yields NaN; keep the stored
						// y a finite number so the document stays schema-valid.
						point.y = Number.isFinite(value) ? value : 0;
						onEdit();
					}}
					aria-label={`Series ${seriesIndex + 1} point ${pointIndex + 1} y`}
				/>
				<Button
					class="row-control"
					variant="icon-danger"
					onclick={() => {
						series.points.splice(pointIndex, 1);
						onEdit();
					}}
				>
					<span class="sr-only">{`Remove point ${pointIndex + 1}`}</span>
					<UiIcon name="x" />
				</Button>
			</div>
		{/each}
		<Button
			onclick={() => {
				series.points.push({ x: '', y: 0 });
				onEdit();
			}}
		>
			Add point
		</Button>
	</div>
{/each}
<Button
	onclick={() => {
		(block.series ??= []).push({
			name: `Series ${(block.series?.length ?? 0) + 1}`,
			points: []
		});
		onEdit();
	}}
>
	Add series
</Button>
<BindingEditor bind:binding={block.binding} {onEdit} />

<style>
	/* The `.field-label` / input reset, the `.field-row` wrap + control floor, the
	   `.row-control` button treatment and `.sr-only` live in the workspace-scoped
	   form-fields.css / sr-only.css (under `.block-card`); only the component-specific
	   rules remain. */
	.field-row {
		display: flex;
		align-items: center;
		gap: var(--space-2);
		margin-bottom: var(--space-3);
	}

	.series {
		margin: var(--space-4) 0;
		padding: var(--space-3) var(--space-4);
		border: 1px dashed var(--color-ink-12);
		border-radius: var(--radius-sm);
	}

	.label-field {
		display: block;
		width: 100%;
	}
</style>
