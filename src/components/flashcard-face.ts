import { transaction } from "@webwriter/widget/transaction";
import { css, html, nothing, unsafeCSS, type TemplateResult } from "lit";
import { FlashcardsElement } from "./flashcards-element";
import { icon, iconStyles } from "./icons";
import { controlStyles } from "./styles";

const HINT = "webwriter-flashcard-hint";

/** Selectors of slotted content that is not running text. */
const MEDIA: string = "audio, canvas, figure, iframe, img, math, picture, pre, svg, table, video";

/**
 * A side of a flashcard: rich authored content, such as paragraphs with formatting and formulas, pictures and audio,
 * and an optional `<webwriter-flashcard-hint>` as its last child.
 */
export abstract class FlashcardFace extends FlashcardsElement {
	static styles = [controlStyles, iconStyles, css`
		:host {
			display: block;
			min-inline-size: 0;
		}

		.face {
			display: flex;
			flex-direction: column;
			gap: 0.35rem;
		}

		.label {
			font-size: 0.75rem;
			font-weight: 600;
			letter-spacing: 0.04em;
			text-transform: uppercase;
			color: var(--flashcards-muted, currentColor);
			-webkit-user-select: none;
			user-select: none;
			position: var(--flashcard-label-position, static);
			inset-block-start: 0.6rem;
			inset-inline-start: 0.9rem;
		}

		slot {
			display: block;
			overflow-wrap: break-word;
			pointer-events: auto;
			font-size: var(--flashcard-font-size, 1em);
			text-align: var(--flashcard-text-align, start);
		}

		::slotted(:first-child) {
			margin-block-start: 0;
		}

		::slotted(:last-child) {
			margin-block-end: 0;
		}

		::slotted(:is(${unsafeCSS(MEDIA)})) {
			box-sizing: border-box;
			max-inline-size: 100%;
		}

		/* Document themes scale images inside <picture> (shadow styles cannot reach the <img>); without one, wide content
		   scrolls inside the side instead of widening the page. */
		::slotted(:is(picture, figure, table, pre, math[display="block"])) {
			overflow-x: auto;
		}

		::slotted(img) {
			block-size: auto;
		}

		::slotted(:is(audio, picture, img, video, figure)) {
			display: block;
			margin-inline: auto;
		}

		::slotted(:is(audio, video)) {
			min-inline-size: 0;
			inline-size: min(100%, 22rem);
		}

		::slotted(:is(ul, ol)) {
			display: inline-block;
			text-align: start;
		}

		::slotted(webwriter-flashcard-hint) {
			font-size: 0.87em;
			text-align: start;
		}

		.add-hint {
			align-self: flex-start;
			position: var(--flashcard-label-position, static);
			inset-block-start: 0.3rem;
			inset-inline-end: 0.65rem;
			pointer-events: auto;
		}
	`];

	/** `true` for the front, `false` for the back. */
	protected abstract readonly isFront: boolean;

	#observer = new MutationObserver(() => this.requestUpdate());

	connectedCallback(): void {
		super.connectedCallback();
		this.#observer.observe(this, { childList: true });
	}

	disconnectedCallback(): void {
		super.disconnectedCallback();
		this.#observer.disconnect();
	}

	private get hint(): Element | undefined {
		return Array.from(this.children).find(child => child.localName === HINT);
	}

	/** Adds an empty hint at the end of this side (edit mode). */
	addHint(): void {
		if (!this.isConnected || !this.editable || this.hint) return;
		const hint = this.ownerDocument.createElement(HINT);
		const paragraph: HTMLParagraphElement = this.ownerDocument.createElement("p");
		hint.append(paragraph);
		transaction(this, () => this.append(hint));
		hint.openForEditing?.();
		this.placeCaret(paragraph);
	}

	#sideLabel(): string {
		return this.isFront ? this.msg("Front") : this.msg("Back");
	}

	render(): TemplateResult {
		const editing: boolean = this.editable;
		const label: string = this.#sideLabel();
		return html`<div class="face" part="face">
			<span class="label" part="label" aria-hidden=${editing ? "false" : "true"}>${label}</span>
			<slot style=${`--ww-placeholder: var(--flashcards-placeholder-override, "${label}")`}></slot>
			${editing && !this.hint ? html`<button type="button" class="add-hint icon-button quiet edit-only" data-ww-capture-selection="false"
				aria-label=${this.msg("Add hint")} title=${this.msg("Add hint")} @click=${() => this.addHint()}>${icon("hint")}</button>` : nothing}
		</div>`;
	}
}
