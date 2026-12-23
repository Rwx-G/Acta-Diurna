import type { Attachment } from 'svelte/attachments';
import type { EditorContext } from './editor-context';
import type { DropTarget, EditorElementRef } from './editor-state';

// A private type, so a text field under the pointer never accepts the drop as text.
const DRAG_TYPE = 'application/x-acta-element';

/**
 * Makes an editor card draggable by its own handle and a drop target for the others.
 * A block lands beside a block or at the end of a section; a section lands beside a
 * section. The move buttons remain the keyboard path.
 */
export function reorderable(
	editor: EditorContext,
	self: EditorElementRef
): Attachment<HTMLElement> {
	return (card) => {
		const handle = card.querySelector<HTMLElement>('[data-drag-handle]');
		if (!handle) return;
		const controller = new AbortController();
		const { signal } = controller;
		handle.draggable = true;

		handle.addEventListener(
			'dragstart',
			(event) => {
				if (!editor.editable || !event.dataTransfer) {
					event.preventDefault();
					return;
				}
				event.dataTransfer.setData(DRAG_TYPE, self.id);
				event.dataTransfer.effectAllowed = 'move';
				event.dataTransfer.setDragImage(card, 16, 16);
				editor.dragged = self;
			},
			{ signal }
		);
		handle.addEventListener(
			'dragend',
			() => {
				editor.dragged = null;
				editor.dropTarget = null;
			},
			{ signal }
		);

		function positionFor(event: DragEvent): DropTarget['position'] | null {
			if (!editor.dragged) return null;
			if (self.kind === 'section' && editor.dragged.kind === 'block') return 'inside';
			if (self.kind !== editor.dragged.kind) return null;
			const { top, height } = card.getBoundingClientRect();
			return event.clientY < top + height / 2 ? 'before' : 'after';
		}

		card.addEventListener(
			'dragover',
			(event) => {
				const position = positionFor(event);
				if (!position) return;
				event.preventDefault();
				event.stopPropagation();
				const current = editor.dropTarget;
				if (current?.id !== self.id || current.position !== position) {
					editor.dropTarget = { ...self, position };
				}
			},
			{ signal }
		);
		card.addEventListener(
			'drop',
			(event) => {
				const position = positionFor(event);
				if (!position) return;
				event.preventDefault();
				event.stopPropagation();
				editor.dropTarget = { ...self, position };
				editor.drop();
			},
			{ signal }
		);
		return () => controller.abort();
	};
}
