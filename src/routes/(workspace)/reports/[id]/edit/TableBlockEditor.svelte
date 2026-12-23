<script lang="ts">
	import { rowKeyColumn, type Scales, type TableBlock } from '#lib/schema/index.ts';
	import Button from '#lib/ui/Button.svelte';
	import UiIcon from '#lib/ui/UiIcon.svelte';
	import BindingEditor from './BindingEditor.svelte';
	import LinkTargetSelect from './LinkTargetSelect.svelte';
	import { moveItem, moveTableRow, removeTableRow, setTableRowLink } from './editor-state';

	interface Props {
		block: TableBlock;
		/** Document scales, for the optional per-column conditional formatting (7.5). */
		scales?: Scales;
		onEdit: () => void;
	}

	let { block = $bindable(), scales, onEdit }: Props = $props();

	const scaleOptions = $derived(scales ?? []);

	// A live "duplicate key" hint per column index: the optimistic twin of the
	// schema's dup-key 422, so the author sees the collision before the round-trip
	// rather than discovering it as a save failure. Keyed by index because the key
	// itself is what collides.
	let duplicateKeyIndex = $state<number | null>(null);

	function renameColumnKey(columnIndex: number, key: string): void {
		const oldKey = block.columns[columnIndex].key;
		if (key === oldKey) {
			duplicateKeyIndex = null;
			return;
		}
		// Column keys index the row records, so renaming a column onto a key another
		// column already owns would overwrite that column's cells across every row -
		// silent data loss the schema's dup-key refine also rejects. Guard it: keep
		// the old key, surface the collision, and let the author choose another name.
		if (block.columns.some((column, index) => index !== columnIndex && column.key === key)) {
			duplicateKeyIndex = columnIndex;
			return;
		}
		duplicateKeyIndex = null;
		block.columns[columnIndex].key = key;
		// Static rows are keyed by column key: migrate values so a rename never
		// silently orphans a column of data.
		for (const row of block.rows ?? []) {
			if (oldKey in row) {
				row[key] = row[oldKey];
				delete row[oldKey];
			}
		}
		if (block.rowKey === oldKey) block.rowKey = key;
		// The binding rebuilds the column under its own key at the next refill.
		for (const { name, slot } of block.binding?.fields ?? []) {
			if (slot?.role === 'column' && (slot.key ?? name) === oldKey) slot.key = key;
		}
	}

	function removeColumn(columnIndex: number): void {
		const key = block.columns[columnIndex].key;
		if (block.rowKey === key) delete block.rowKey;
		block.columns.splice(columnIndex, 1);
		for (const row of block.rows ?? []) {
			delete row[key];
		}
		// Left on the binding, the column would come back at the next refill.
		for (const field of block.binding?.fields ?? []) {
			if (field.slot?.role === 'column' && (field.slot.key ?? field.name) === key) {
				delete field.slot;
			}
		}
	}

	const automaticRowKey = $derived.by(() => {
		const key = rowKeyColumn({ columns: block.columns, rows: block.rows });
		return block.columns.find((column) => column.key === key)?.label;
	});
	const needsRowKey = $derived(
		block.columns.some((column) => column.showChange) ||
			(block.rowLinks ?? []).some((link) => link !== null)
	);
	const filledFromData = $derived(block.binding?.dataSetId !== undefined);

	// Each cell is a live input: a bound table of thousands of rows would freeze the
	// page if they were all rendered.
	const ROWS_PER_PAGE = 50;
	let visibleRows = $state(ROWS_PER_PAGE);
	const hiddenRows = $derived(Math.max(0, (block.rows?.length ?? 0) - visibleRows));
</script>

<p class="field-label">Columns</p>
<!-- Index-keyed `{#each}`: reorder is adjacent-swap-only (`moveItem` ±1), so the
     keyed list never reshuffles non-adjacent entries and the index stays a stable
     key. A non-swap mutation would need an item-stable key instead. -->
{#each block.columns as column, columnIndex (columnIndex)}
	<div class="field-row">
		<input
			value={column.key}
			placeholder="key"
			oninput={(event) => {
				renameColumnKey(columnIndex, event.currentTarget.value);
				onEdit();
			}}
			aria-label={`Column ${columnIndex + 1} key`}
			aria-invalid={duplicateKeyIndex === columnIndex}
			aria-describedby={duplicateKeyIndex === columnIndex
				? `column-key-error-${block.id}`
				: undefined}
		/>
		<input
			value={column.label}
			placeholder="Label"
			oninput={(event) => {
				column.label = event.currentTarget.value;
				onEdit();
			}}
			aria-label={`Column ${columnIndex + 1} label`}
		/>
		<select
			value={column.scaleRef ?? ''}
			onchange={(event) => {
				const value = event.currentTarget.value;
				if (value === '') delete column.scaleRef;
				else column.scaleRef = value;
				onEdit();
			}}
			aria-label={`Column ${columnIndex + 1} scale`}
		>
			<option value="">Plain text</option>
			{#each scaleOptions as scale (scale.key)}
				<option value={scale.key}>{scale.label}</option>
			{/each}
		</select>
		<label
			class="show-change"
			title="Readers of the next published issue see how each number changed. The preview does not show it."
		>
			<input
				type="checkbox"
				checked={column.showChange ?? false}
				onchange={(event) => {
					if (event.currentTarget.checked) column.showChange = true;
					else delete column.showChange;
					onEdit();
				}}
				aria-label={`Column ${columnIndex + 1} shows changes`}
			/>
			Changes
		</label>
		<div class="row-controls">
			<Button
				class="row-control"
				variant="icon"
				onclick={() => {
					moveItem(block.columns, columnIndex, -1);
					onEdit();
				}}
				disabled={columnIndex === 0}
			>
				<span class="sr-only">{`Move column ${columnIndex + 1} left`}</span>
				<UiIcon name="chevron-left" />
			</Button>
			<Button
				class="row-control"
				variant="icon"
				onclick={() => {
					moveItem(block.columns, columnIndex, 1);
					onEdit();
				}}
				disabled={columnIndex === block.columns.length - 1}
			>
				<span class="sr-only">{`Move column ${columnIndex + 1} right`}</span>
				<UiIcon name="chevron-right" />
			</Button>
			<Button
				class="row-control"
				variant="icon-danger"
				onclick={() => {
					removeColumn(columnIndex);
					onEdit();
				}}
				disabled={block.columns.length === 1}
			>
				<span class="sr-only">{`Remove column ${columnIndex + 1}`}</span>
				<UiIcon name="x" />
			</Button>
		</div>
	</div>
{/each}
{#if duplicateKeyIndex !== null}
	<p id={`column-key-error-${block.id}`} class="field-error" role="alert">
		That column key is already in use. Column keys must be unique, so the rename was not applied.
		Choose a different key.
	</p>
{/if}
<Button
	onclick={() => {
		// A collision-free key: a counter like `column-${length + 1}` reuses a stale
		// key after a delete (delete column-2, "Add column" regenerates column-2), and
		// the duplicate would clobber the surviving column's row cells. A UUID slug is
		// unique by construction; the human-facing LABEL stays the friendly counter.
		block.columns.push({
			key: crypto.randomUUID(),
			label: `Column ${block.columns.length + 1}`
		});
		onEdit();
	}}
>
	Add column
</Button>
{#if needsRowKey}
	<label class="field-row">
		<span class="field-label">Recognize each row by</span>
		<select
			value={block.rowKey ?? ''}
			onchange={(event) => {
				const value = event.currentTarget.value;
				if (value === '') delete block.rowKey;
				else block.rowKey = value;
				onEdit();
			}}
		>
			<option value="">
				{automaticRowKey === undefined ? 'Choose a column' : `Automatic (${automaticRowKey})`}
			</option>
			{#each block.columns as column (column.key)}
				<option value={column.key}>{column.label}</option>
			{/each}
		</select>
	</label>
	{#if block.rowKey === undefined && automaticRowKey === undefined && block.rows?.length}
		<p class="row-key-hint">
			No single column names the rows. Choose one, or changes and row links cannot follow a row from
			one issue to the next.
		</p>
	{/if}
{/if}

<p class="field-label">
	{filledFromData ? 'Rows (replaced by the next refill)' : 'Rows'}
</p>
{#each (block.rows ?? []).slice(0, visibleRows) as row, rowIndex (rowIndex)}
	<div class="field-row">
		{#each block.columns as column (column.key)}
			<input
				value={String(row[column.key] ?? '')}
				placeholder={column.label}
				oninput={(event) => {
					row[column.key] = event.currentTarget.value;
					onEdit();
				}}
				aria-label={`Row ${rowIndex + 1}, ${column.label}`}
			/>
		{/each}
		<LinkTargetSelect
			value={block.rowLinks?.[rowIndex]}
			label={`Row ${rowIndex + 1} internal link`}
			onChange={(sectionId) => {
				setTableRowLink(block, rowIndex, sectionId);
				onEdit();
			}}
		/>
		<div class="row-controls">
			<Button
				class="row-control"
				variant="icon"
				onclick={() => {
					moveTableRow(block, rowIndex, -1);
					onEdit();
				}}
				disabled={rowIndex === 0}
			>
				<span class="sr-only">{`Move row ${rowIndex + 1} up`}</span>
				<UiIcon name="chevron-up" />
			</Button>
			<Button
				class="row-control"
				variant="icon"
				onclick={() => {
					moveTableRow(block, rowIndex, 1);
					onEdit();
				}}
				disabled={rowIndex === (block.rows?.length ?? 0) - 1}
			>
				<span class="sr-only">{`Move row ${rowIndex + 1} down`}</span>
				<UiIcon name="chevron-down" />
			</Button>
			<Button
				class="row-control"
				variant="icon-danger"
				onclick={() => {
					removeTableRow(block, rowIndex);
					onEdit();
				}}
			>
				<span class="sr-only">{`Remove row ${rowIndex + 1}`}</span>
				<UiIcon name="x" />
			</Button>
		</div>
	</div>
{/each}
{#if hiddenRows > 0}
	<Button onclick={() => (visibleRows += ROWS_PER_PAGE)}>
		Show more rows ({hiddenRows} hidden)
	</Button>
{/if}
<Button
	onclick={() => {
		const row = Object.fromEntries(block.columns.map((column) => [column.key, '']));
		(block.rows ??= []).push(row);
		visibleRows = Math.max(visibleRows, block.rows.length);
		onEdit();
	}}
>
	Add row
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

	.show-change {
		display: inline-flex;
		align-items: center;
		gap: var(--space-1);
		font-size: var(--text-sm);
	}

	.row-key-hint {
		margin: 0 0 var(--space-3);
		font-size: var(--text-sm);
		color: var(--color-ink-65);
	}

	.field-error {
		margin: 0 0 var(--space-3);
		font-size: var(--text-sm);
		color: var(--color-danger);
	}
</style>
