import { transaction } from "@webwriter/widget/transaction";
import { css, html, nothing, type TemplateResult } from "lit";
import { customElement, state } from "lit/decorators.js";
import { FlashcardsElement } from "../components/flashcards-element";
import { icon, iconStyles } from "../components/icons";
import { controlStyles } from "../components/styles";

declare global {
	interface HTMLElementTagNameMap {
		"webwriter-flashcard-hint": WebwriterFlashcardHint;
	}
}

let counter: number = 0;

/**
 * A hint is one or more `<p>` at the end of a `<webwriter-flashcard-front>` or `<webwriter-flashcard-back>`.
 * It opens with a button and is printed open.
 *
 * @slot - One or more `<p>`.
 * @part toggle - The button that opens and closes the hint.
 * @part content - The hint text.
 */
@customElement("webwriter-flashcard-hint")
export class WebwriterFlashcardHint extends FlashcardsElement {
	static styles = [controlStyles, iconStyles, css`
		:host {
			display: block;
			font-size: 0.95em;
		}

		.toggle {
			min-block-size: 2rem;
			padding: 0.15em 0.6em;
			border-style: dashed;
		}

		.toggle[aria-expanded="true"] {
			border-style: solid;
		}

		.content {
			margin-block-start: 0.4rem;
			padding: 0.4rem 0.75rem;
			border-inline-start: 3px solid var(--ww-theme-accent-5, #c08a00);
			background: color-mix(in srgb, var(--ww-theme-accent-5, #ffc000) 10%, transparent);
			border-radius: 0 0.4rem 0.4rem 0;
		}

		.content[hidden] {
			display: none;
		}

		.hint-actions {
			display: flex;
			align-items: center;
			gap: 0.35em;
		}

		.title {
			display: flex;
			align-items: center;
			gap: 0.35em;
			font-size: 0.8em;
			font-weight: 600;
			-webkit-user-select: none;
			user-select: none;
		}

		slot {
			display: block;
			-webkit-user-select: text;
			user-select: text;
		}

		::slotted(p) {
			min-block-size: 1lh;
			margin-block: 0;
		}

		::slotted(p:not(:first-child)) {
			margin-block-start: 0.5em;
		}

		.print-title {
			display: none;
		}

		@media print {
			.content[hidden] {
				display: block;
			}

			.print-title {
				display: block;
			}
		}

		:host(.ww-beforeprint) {
			.content[hidden] {
				display: block;
			}

			.print-title {
				display: block;
			}
		}
	`];

	#id: string = `hint-${++counter}`;

	@state() private accessor open: boolean = false;
	@state() private accessor editOpen: boolean = false;

	private get cardFace(): HTMLElement | undefined {
		const parent = this.parentElement;
		return parent?.matches("webwriter-flashcard-front, webwriter-flashcard-back") ? parent : undefined;
	}

	connectedCallback(): void {
		super.connectedCallback();
		this.requestUpdate();
	}

	/** @internal Newly inserted hints open so the editor can place the caret in their text. */
	openForEditing(): void {
		this.editOpen = true;
	}

	#toggle = (): void => {
		if (!this.cardFace) return;
		if (this.editable) this.editOpen = !this.editOpen;
		else this.open = !this.open;
	};

	#removeHint = (): void => {
		const parent: HTMLElement | undefined = this.cardFace;
		if (this.editable && parent) transaction(parent, () => this.remove());
	};

	render(): TemplateResult {
		if (!this.cardFace) return html`<slot></slot>`;
		const editing: boolean = this.editable;
		const open: boolean = editing ? this.editOpen : this.open;
		return html`<div class="hint-actions" data-ww-capture-selection=${editing ? "false" : nothing}>
				<button type="button" class="toggle" part="toggle" aria-expanded=${open ? "true" : "false"} aria-controls=${this.#id}
					@click=${this.#toggle}>${icon("hint")}${this.msg("Hint")}</button>
				${editing && open ? html`<button type="button" class="icon-button quiet edit-only"
					aria-label=${this.msg("Remove hint")} title=${this.msg("Remove hint")} @click=${this.#removeHint}>${icon("remove")}</button>` : nothing}
			</div>
			<div class="content" part="content" id=${this.#id} ?hidden=${!open}>
				<div class="print-title title">${icon("hint")}${this.msg("Hint")}</div>
				<slot style=${editing ? `--ww-placeholder: var(--flashcards-placeholder-override, "${this.msg("Hint")}")` : nothing}></slot>
			</div>`;
	}
}
