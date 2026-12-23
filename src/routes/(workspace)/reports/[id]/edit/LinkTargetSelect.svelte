<script lang="ts">
	import { getEditorContext } from './editor-context';

	// Picks the section an internal link opens. A target that no longer exists (its
	// section was deleted) stays listed, so the author sees what is broken and can
	// clear it.
	interface Props {
		value: string | null | undefined;
		label: string;
		disabled?: boolean;
		onChange: (sectionId: string) => void;
	}

	let { value, label, disabled = false, onChange }: Props = $props();

	const editor = getEditorContext();
	const missing = $derived(
		value && !editor.linkTargets.some((target) => target.id === value) ? value : null
	);
</script>

{#if editor.linkTargets.length > 1 || value}
	<select
		value={value ?? ''}
		{disabled}
		aria-label={label}
		onchange={(event) => onChange(event.currentTarget.value)}
	>
		<option value="">No internal link</option>
		{#if missing}<option value={missing}>Missing section ({missing})</option>{/if}
		{#each editor.linkTargets as target (target.id)}
			<option value={target.id}>
				{target.detail ? 'Detail page' : 'Section'}: {target.title || 'Untitled'}
			</option>
		{/each}
	</select>
{/if}
