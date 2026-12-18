import { transaction } from "@webwriter/widget/transaction";
import { css, html, nothing, type PropertyValues, type TemplateResult } from "lit";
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
const supportsPopover: boolean = "popover" in HTMLElement.prototype;

/**
 * A hint is one or more `<p>` at the end of a `<webwriter-flashcard-front>` or `<webwriter-flashcard-back>`.
 * The Hint button opens a speech-bubble popover. The text is printed inline.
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

		.toggle[aria-expanded="true"] {
			border-color: currentColor;
		}

		.hint-actions {
			position: var(--flashcard-label-position, static);
			inset-block-start: 0.3rem;
			inset-inline-end: 0.65rem;
		}

		.content {
			color: inherit;
			inline-size: max-content;
			max-inline-size: min(22rem, calc(100dvi - 1rem));
			padding: 0;
			border: 0;
			background: transparent;
			overflow: visible;
		}

		.bubble {
			--hint-surface: color-mix(in srgb, var(--ww-theme-accent-5, #ffc000) 10%, var(--ww-surface, Canvas));
			--hint-border: var(--ww-border-color, color-mix(in srgb, currentColor 35%, transparent));
			position: relative;
			background: var(--hint-surface);
			border: 1px solid var(--hint-border);
			border-radius: 0.75rem;
			box-shadow: 0 0.3rem 1rem color-mix(in srgb, currentColor 16%, transparent);
		}

		.hint-body {
			max-block-size: min(44dvb, 18rem);
			padding: 0.6rem 0.8rem;
			overflow: auto;
			overflow-wrap: anywhere;
		}

		@supports (position-area: block-end) {
			.content[popover] {
				inset: auto;
				margin: 0.55rem 0;
				position-area: block-end span-inline-start;
				position-try-fallbacks: flip-block, flip-inline, flip-block flip-inline;
				position-visibility: anchors-visible;
			}
		}

		@supports (container-type: anchored) {
			.content[popover] { container-type: anchored; }

			.bubble::before {
				content: "";
				position: absolute;
				inset-block-start: -0.36rem;
				inset-inline-end: 0.8rem;
				inline-size: 0.6rem;
				block-size: 0.6rem;
				transform: rotate(45deg);
				background: var(--hint-surface);
				border-top: 1px solid var(--hint-border);
				border-left: 1px solid var(--hint-border);
				pointer-events: none;
			}

			@container anchored(fallback: flip-block) or anchored(fallback: flip-block flip-inline) {
				.bubble::before {
					inset-block-start: auto;
					inset-block-end: -0.36rem;
					transform: rotate(225deg);
				}
			}

			@container anchored(fallback: flip-inline) or anchored(fallback: flip-block flip-inline) {
				.bubble::before {
					inset-inline-start: 0.8rem;
					inset-inline-end: auto;
				}
			}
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
			font-weight: 600;
		}

		@media print {
			.hint-actions { display: none; }
			.content {
				display: block;
				position: static;
				inline-size: auto;
				max-inline-size: none;
				margin: 0.4rem 0 0;
			}
			.bubble { box-shadow: none; }
			.bubble::before { display: none; }
			.hint-body {
				max-block-size: none;
				overflow: visible;
			}
			.print-title { display: block; }
		}
	`];

	#id: string = `hint-${++counter}`;

	@state() private accessor open: boolean = false;
	#editing = false;
	#printEvents: AbortController | undefined;

	private get cardFace(): HTMLElement | undefined {
		const parent = this.parentElement;
		return parent?.matches("webwriter-flashcard-front, webwriter-flashcard-back") ? parent : undefined;
	}

	connectedCallback(): void {
		super.connectedCallback();
		const win = this.ownerDocument.defaultView;
		if (win) {
			this.#printEvents = new AbortController();
			const { signal } = this.#printEvents;
			const media = win.matchMedia("print");
			const closeForPrint = () => { if (media.matches) this.close(); };
			win.addEventListener("beforeprint", this.close, { signal });
			media.addEventListener("change", closeForPrint, { signal });
			closeForPrint();
		}
		this.requestUpdate();
	}

	disconnectedCallback(): void {
		super.disconnectedCallback();
		this.#printEvents?.abort();
		this.#printEvents = undefined;
		this.open = false;
	}

	protected willUpdate(changed: PropertyValues): void {
		super.willUpdate(changed);
		if (this.#editing !== this.editable) this.close();
		this.#editing = this.editable;
	}

	/** @internal Newly inserted hints open so the editor can place the caret in their text. */
	openForEditing(): void {
		void this.updateComplete.then(() => {
			if (this.isConnected && this.editable) this.renderRoot.querySelector<HTMLButtonElement>(".toggle")?.click();
		});
	}

	/** @internal A hint closes when its card face goes out of view. */
	close = (): void => {
		if (!this.open) return;
		if (supportsPopover) {
			const panel = this.renderRoot?.querySelector<HTMLElement>(".content:popover-open");
			panel?.hidePopover();
		}
		this.open = false;
	};

	#toggleFallback = (): void => { this.open = !this.open; };

	#syncOpen = (event: ToggleEvent): void => { this.open = event.newState === "open"; };

	#removeHint = (): void => {
		const parent: HTMLElement | undefined = this.cardFace;
		if (this.editable && parent) transaction(parent, () => this.remove());
	};

	render(): TemplateResult {
		if (!this.cardFace) return html`<slot></slot>`;
		const editing: boolean = this.editable;
		return html`<div class="hint-actions" data-ww-capture-selection=${editing ? "false" : nothing}>
				<button type="button" class="toggle icon-button quiet" part="toggle" aria-label=${this.msg("Hint")} title=${this.msg("Hint")}
					aria-expanded=${this.open ? "true" : "false"} aria-controls=${this.#id} popovertarget=${supportsPopover ? this.#id : nothing}
					@click=${supportsPopover ? nothing : this.#toggleFallback}>${icon("hint")}</button>
			</div>
			<div class="content" part="content" id=${this.#id} popover=${supportsPopover ? "auto" : nothing}
				?hidden=${!supportsPopover && !this.open} @beforetoggle=${this.#syncOpen}>
				<div class="bubble">
					<div class="hint-body">
						<span class="print-title">${this.msg("Hint")}</span>
						<slot style=${editing ? `--ww-placeholder: var(--flashcards-placeholder-override, "${this.msg("Hint")}")` : nothing}></slot>
						${editing ? html`<button type="button" class="icon-button quiet edit-only" data-ww-capture-selection="false"
							aria-label=${this.msg("Remove hint")} title=${this.msg("Remove hint")} @click=${this.#removeHint}>${icon("remove")}</button>` : nothing}
					</div>
				</div>
			</div>`;
	}
}
