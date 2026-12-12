import { transaction } from "@webwriter/widget/transaction";
import { css, html, nothing, unsafeCSS, type TemplateResult } from "lit";
import { classMap } from "lit/directives/class-map.js";
import { FlashcardsElement } from "./flashcards-element";
import { icon, iconStyles } from "./icons";
import { controlStyles } from "./styles";

const HINT: string = "webwriter-flashcard-hint";

/** Selectors of slotted content that is not running text. */
const MEDIA: string = "audio, canvas, figure, iframe, img, picture, pre, svg, table, video";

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
			color: color-mix(in srgb, currentColor 65%, transparent);
			-webkit-user-select: none;
			user-select: none;
		}

		slot {
			display: block;
			overflow-wrap: break-word;
		}

		/* The card sets these while learners study: centred, larger text and the label in the top corner of the side. */
		.study slot {
			font-size: var(--flashcard-font-size, 1em);
			text-align: var(--flashcard-text-align, start);
		}

		.study .label {
			position: var(--flashcard-label-position, static);
			inset-block-start: 0.6rem;
			inset-inline-start: 0.9rem;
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
		::slotted(:is(picture, figure, table, pre)) {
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

		.study ::slotted(:is(ul, ol)) {
			display: inline-block;
			text-align: start;
		}

		.study ::slotted(webwriter-flashcard-hint) {
			font-size: 0.87em;
			text-align: start;
		}

		.add-hint {
			align-self: flex-start;
			font-size: 0.875em;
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
		const hint: HTMLElement = this.ownerDocument.createElement(HINT);
		const paragraph: HTMLParagraphElement = this.ownerDocument.createElement("p");
		hint.append(paragraph);
		transaction(this, () => this.append(hint));
		this.placeCaret(paragraph);
	}

	#sideLabel(): string {
		return this.isFront ? this.msg("Front") : this.msg("Back");
	}

	render(): TemplateResult {
		const editing: boolean = this.editable;
		const label: string = this.#sideLabel();
		return html`<div class=${classMap({ face: true, study: !editing })} part="face">
			<span class="label" part="label" aria-hidden=${editing ? "false" : "true"}>${label}</span>
			<slot style=${`--ww-placeholder: "${label}"`}></slot>
			${editing && !this.hint ? html`<button type="button" class="add-hint quiet edit-only" data-ww-capture-selection="false"
				@click=${() => this.addHint()}>${icon("hint")}${this.msg("Add hint")}</button>` : nothing}
		</div>`;
	}
}
