import { transaction } from "@webwriter/widget/transaction";
import { css, html, type TemplateResult } from "lit";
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
 * A hint that learners open on request: one or more `<p>`. As a direct child of `<webwriter-flashcards>` (after the
 * title), it is a hint on the whole deck; as the last child of a `<webwriter-flashcard-front>` or
 * `<webwriter-flashcard-back>`, it is a hint on that side of one card. It opens with a button and is printed open.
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

		.editing .content {
			margin-block-start: 0;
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

		.title button {
			margin-inline-start: auto;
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

	#removeHint = (): void => {
		const parent: HTMLElement | null = this.parentElement;
		if (this.editable && parent) transaction(parent, () => this.remove());
	};

	render(): TemplateResult {
		if (this.editable) {
			return html`<div class="editing">
				<div class="content" part="content">
					<div class="title edit-only" data-ww-capture-selection="false">${icon("hint")}${this.msg("Hint")}
						<button type="button" class="icon-button quiet" aria-label=${this.msg("Remove hint")} title=${this.msg("Remove hint")}
							@click=${this.#removeHint}>${icon("remove")}</button>
					</div>
					<slot style=${`--ww-placeholder: "${this.msg("Hint")}"`}></slot>
				</div>
			</div>`;
		}
		return html`<button type="button" class="toggle" part="toggle" aria-expanded=${this.open ? "true" : "false"} aria-controls=${this.#id}
				@click=${() => (this.open = !this.open)}>${icon("hint")}${this.msg("Hint")}</button>
			<div class="content" part="content" id=${this.#id} ?hidden=${!this.open}>
				<div class="print-title title">${icon("hint")}${this.msg("Hint")}</div>
				<slot></slot>
			</div>`;
	}
}
