import { enhance, type SubmitFunction } from '$app/forms';
import { fromAction, type Attachment } from 'svelte/attachments';

/** Progressive form enhancement as an attachment: SvelteKit only ships it as an action. */
export function enhanceForm(submit?: SubmitFunction): Attachment<HTMLFormElement> {
	return fromAction((form: HTMLFormElement) => enhance(form, submit));
}
