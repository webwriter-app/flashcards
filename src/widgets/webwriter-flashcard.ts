import { LitElementWw } from "@webwriter/lit";
import { css, html, nothing, type PropertyValues, type TemplateResult } from "lit";
import { customElement } from "lit/decorators.js";
import { classMap } from "lit/directives/class-map.js";
import { FlashcardsElement } from "../components/flashcards-element";
import { controlStyles } from "../components/styles";
import type { CardView, WebwriterFlashcards } from "./webwriter-flashcards";

declare global {
	interface HTMLElementTagNameMap {
		"webwriter-flashcard": WebwriterFlashcard;
	}
}

const FRONT: string = "webwriter-flashcard-front";
const BACK: string = "webwriter-flashcard-back";

/**
 * One card of a `<webwriter-flashcards>` deck: a `<webwriter-flashcard-front>` and a `<webwriter-flashcard-back>`, in
 * this order. The deck shows one side at a time for both study and editing. Outside a deck, and on paper,
 * it shows both sides.
 *
 * @slot front - The `<webwriter-flashcard-front>` child.
 * @slot back - The `<webwriter-flashcard-back>` child.
 * @part card - The card.
 * @part side - Each side of the card; also `front` or `back`.
 */
@customElement("webwriter-flashcard")
export class WebwriterFlashcard extends FlashcardsElement {
	static shadowRootOptions: ShadowRootInit = { ...LitElementWw.shadowRootOptions, slotAssignment: "manual" };

	static styles = [controlStyles, css`
		:host {
			display: block;
			box-sizing: border-box;
			container-type: inline-size;
			--card-border: var(--ww-border-color, color-mix(in srgb, currentColor 30%, transparent));
		}

		.card {
			display: flex;
			flex-direction: column;
			gap: 0.4rem;
		}

		.card.inactive {
			display: none;
		}

		.sides {
			display: grid;
			gap: 0.5rem;
		}

		.side {
			box-sizing: border-box;
			display: flex;
			flex-direction: column;
			min-inline-size: 0;
			padding: 0.75rem 1rem;
			border: 1px solid var(--card-border);
			border-radius: 0.75rem;
			background: var(--ww-surface, Canvas);
		}

		.side slot {
			display: block;
		}

		/* The card owns its frame. Faces opt their authored content and controls back into hit testing. */
		.editing .side ::slotted(*) {
			pointer-events: none;
		}

		/* In a deck, both sides lie on top of each other and the card turns around its vertical axis. */
		.study:not(.inactive) {
			pointer-events: auto;
			perspective: 1600px;
		}

		.study .sides {
			gap: 0;
			transform-style: preserve-3d;
			transition: transform 0.45s ease;
		}

		.study .side {
			--flashcard-font-size: 1.15em;
			--flashcard-text-align: center;
			--flashcard-label-position: absolute;
			position: relative;
			grid-area: 1 / 1;
			justify-content: center;
			min-block-size: 10rem;
			padding: 2rem 1.5rem 1.5rem;
			box-shadow: 0 1px 3px color-mix(in srgb, currentColor 12%, transparent);
			backface-visibility: hidden;
			-webkit-backface-visibility: hidden;
		}

		/* The side that turns away hides when it is edge-on, so that it leaves the accessibility tree at once (inert) and
		   the screen half-way through the turn. The side that turns up shows at once and can take the focus. */
		.study .side[inert] {
			visibility: hidden;
			transition: visibility 0s 0.22s;
		}

		.study .back,
		.study.reversed .front {
			transform: rotateY(180deg);
		}

		.study.reversed .back {
			transform: none;
		}

		.study.flipped .sides {
			transform: rotateY(180deg);
		}

		/* Outside a deck, both sides are visible. */
		.plain .sides {
			grid-template-columns: repeat(2, minmax(0, 1fr));
		}

		@container (max-width: 32rem) {
			.plain .sides {
				grid-template-columns: minmax(0, 1fr);
			}
		}

		@media (prefers-reduced-motion: reduce) {
			.study .sides,
			.study .side[inert] {
				transition: none;
			}
		}

		@media print {
			:host {
				break-inside: avoid;
			}

			.card.inactive {
				display: flex;
			}

			.study .sides {
				grid-template-columns: repeat(2, minmax(0, 1fr));
				gap: 0.5rem;
				transform: none !important;
				transition: none !important;
			}

			.study .side {
				grid-area: auto;
				justify-content: flex-start;
				min-block-size: 0;
				padding: 0.5rem 0.75rem;
				box-shadow: none;
				transform: none !important;
				visibility: visible !important;
				transition: none !important;
				--flashcard-font-size: 1em;
				--flashcard-text-align: start;
				--flashcard-label-position: static;
			}
		}

		:host(.ww-beforeprint) {
			break-inside: avoid;

			.card.inactive {
				display: flex;
			}

			.study .sides {
				grid-template-columns: repeat(2, minmax(0, 1fr));
				gap: 0.5rem;
				transform: none !important;
				transition: none !important;
			}

			.study .side {
				grid-area: auto;
				justify-content: flex-start;
				min-block-size: 0;
				padding: 0.5rem 0.75rem;
				box-shadow: none;
				transform: none !important;
				visibility: visible !important;
				transition: none !important;
				--flashcard-font-size: 1em;
				--flashcard-text-align: start;
				--flashcard-label-position: static;
			}
		}
	`];

	#observer = new MutationObserver(() => this.requestUpdate());

	connectedCallback(): void {
		super.connectedCallback();
		this.#observer.observe(this, { childList: true });
	}

	disconnectedCallback(): void {
		super.disconnectedCallback();
		this.#observer.disconnect();
	}

	private get deck(): WebwriterFlashcards | undefined {
		const parent: HTMLElement | null = this.parentElement;
		return parent?.localName === "webwriter-flashcards" && "cardView" in parent ? parent as WebwriterFlashcards : undefined;
	}

	private get view(): CardView | undefined {
		return this.deck?.cardView(this);
	}

	protected updated(changed: PropertyValues): void {
		super.updated(changed);
		const front: Element | undefined = Array.from(this.children).find(child => child.localName === FRONT);
		const back: Element | undefined = Array.from(this.children).find(child => child.localName === BACK);
		const other: Node[] = Array.from(this.childNodes).filter(node => node !== front && node !== back
			&& (node instanceof Element || (node instanceof Text && node.data.trim() !== "")));
		for (const [name, nodes] of [["front", front ? [front] : []], ["back", back ? [back] : []], ["other", other]] as const) {
			const slot: HTMLSlotElement | null = this.renderRoot.querySelector<HTMLSlotElement>(`slot[name="${name}"]`);
			if (!slot) continue;
			const assigned: Node[] = slot.assignedNodes();
			if (assigned.length !== nodes.length || assigned.some((node, index) => node !== nodes[index])) slot.assign(...(nodes as (Element | Text)[]));
		}
	}

	render(): TemplateResult {
		const view: CardView | undefined = this.view;
		const frontShown: boolean = view?.reversed === view?.flipped;
		// Keep the card padding outside the slot wrappers so WebWriter treats it as a shadow surface.
		return html`<div class=${classMap({
			card: true, study: Boolean(view), plain: !view, inactive: Boolean(view && !view.active),
			flipped: Boolean(view?.flipped), reversed: Boolean(view?.reversed), editing: this.editable,
		})} part="card">
			<div class="sides">
				<div class="side front" part="side front" ?inert=${view && (!view.active || !frontShown)}><div><slot name="front"></slot></div></div>
				<div class="side back" part="side back" ?inert=${view && (!view.active || frontShown)}><div><slot name="back"></slot></div></div>
			</div>
			${view && this.editable ? html`<slot name="other"></slot>` : nothing}
		</div>`;
	}
}
