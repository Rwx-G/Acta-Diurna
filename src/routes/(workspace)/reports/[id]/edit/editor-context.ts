import { getContext, setContext } from 'svelte';
import type { DropTarget, EditorElementRef } from './editor-state';

/** A section an internal link can open. */
export interface LinkTarget {
	id: string;
	title: string;
	detail: boolean;
}

/**
 * What the deeply nested field editors need from the report editor: the sections an
 * internal link can target (runs, table rows and findings all offer them) and the
 * drag-and-drop in progress.
 */
export interface EditorContext {
	readonly linkTargets: LinkTarget[];
	readonly editable: boolean;
	dragged: EditorElementRef | null;
	dropTarget: DropTarget | null;
	drop: () => void;
}

const CONTEXT = Symbol('report-editor');

/** Inert outside the report editor, so a field editor still mounts on its own. */
const STANDALONE: EditorContext = {
	linkTargets: [],
	editable: false,
	dragged: null,
	dropTarget: null,
	drop: () => {}
};

export function setEditorContext(context: EditorContext): void {
	setContext(CONTEXT, context);
}

export function getEditorContext(): EditorContext {
	return getContext<EditorContext | undefined>(CONTEXT) ?? STANDALONE;
}
