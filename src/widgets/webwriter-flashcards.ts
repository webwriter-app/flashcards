import type { MsgFn } from "@lit/localize";
import { str } from "@lit/localize";
import { computed, LitElementWw, signal } from "@webwriter/lit";
import { Shortcuts } from "@webwriter/lit/shortcuts";
import { transaction } from "@webwriter/widget/transaction";
import { html, nothing, type PropertyValues, type TemplateResult } from "lit";
import { customElement, property, state } from "lit/decorators.js";
import { deckStyles } from "../components/deck-styles";
import { FlashcardsElement } from "../components/flashcards-element";
import { icon, iconStyles } from "../components/icons";
import { spokenText } from "../components/spoken-text";
import { controlStyles } from "../components/styles";
import { DIRECTIONS, RATINGS, StudySession, type Direction, type Rating, type StudyItem } from "../model/study-session";

declare global {
	interface HTMLElementTagNameMap {
		"webwriter-flashcards": WebwriterFlashcards;
	}
}

/** @internal How a card shows itself: the deck tells it. */
export type CardView =
	| { mode: "edit"; index: number; count: number }
	| { mode: "study"; active: boolean; flipped: boolean; reversed: boolean };

const CARD: string = "webwriter-flashcard";
const HINT: string = "webwriter-flashcard-hint";
const INTERACTIVE: string = "a[href], audio, video, button, input, select, textarea, summary, label, details, [contenteditable], [tabindex]";

function directionLabel(widget: { msg: MsgFn }, direction: Direction): string {
	switch (direction) {
		case "back-to-front":
			return widget.msg("Back first");
		case "mixed":
			return widget.msg("Random side first");
		case "both":
			return widget.msg("Both directions");
		default:
			return widget.msg("Front first");
	}
}

function ratingLabel(widget: { msg: MsgFn }, rating: Rating): string {
	switch (rating) {
		case "again":
			return widget.msg("Again");
		case "hard":
			return widget.msg("Hard");
		case "good":
			return widget.msg("Good");
		default:
			return widget.msg("Easy");
	}
}

/**
 * A deck of flashcards for self-study. Learners see one card at a time, flip it to see the other side, rate how well
 * they knew it (Again, Hard, Good, Easy) and see how many cards they know. They can study front to back, back to
 * front, from a random side or in both directions, and shuffle the deck. With `spaced-repetition`, cards come back
 * within the session until they are known. The learner's progress stays in memory: the authored HTML is the only
 * thing that is saved.
 *
 * Children, in this order: an optional `<p>` as title or instructions, an optional `<webwriter-flashcard-hint>`, then
 * one or more `<webwriter-flashcard>`. No `slot` attributes are needed.
 *
 * Keys: Space (or Enter on the card) flips the card, the arrow keys move to the previous and next card, 1 to 4 rate it.
 *
 * @slot prompt - The first direct `<p>` child: a title or instructions.
 * @slot hint - The first direct `<webwriter-flashcard-hint>` child.
 * @slot cards - The `<webwriter-flashcard>` children.
 * @part deck - The frame around the deck.
 * @part stage - The area that shows the current card, or the results at the end of a round.
 * @part summary - The results at the end of a round, with buttons to review or start over.
 * @part controls - The flip and rating buttons.
 * @part navigation - The previous and next buttons with the progress.
 * @part options - The learner's choice of direction, shuffle and the restart button.
 * @cssprop --flashcards-again - The color of the Again rating.
 * @cssprop --flashcards-hard - The color of the Hard rating.
 * @cssprop --flashcards-good - The color of the Good rating and the progress bar.
 * @cssprop --flashcards-easy - The color of the Easy rating.
 */
@customElement("webwriter-flashcards")
export class WebwriterFlashcards extends FlashcardsElement {
	static shadowRootOptions: ShadowRootInit = { ...LitElementWw.shadowRootOptions, slotAssignment: "manual" };

	static styles = [controlStyles, iconStyles, deckStyles];

	static options = {
		direction: {
			type: "select" as const,
			label: (widget: { msg: MsgFn }) => widget.msg("Direction"),
			options: DIRECTIONS.map(value => ({ value, label: (widget: { msg: MsgFn }) => directionLabel(widget, value) })),
		},
		shuffle: { type: "boolean" as const, label: (widget: { msg: MsgFn }) => widget.msg("Shuffle cards") },
		spacedRepetition: {
			type: "boolean" as const,
			label: (widget: { msg: MsgFn }) => widget.msg("Repeat cards until known"),
			description: (widget: { msg: MsgFn }) => widget.msg("Cards rated Again or Hard come back a few cards later. A card is done after Good twice in a row or Easy once."),
		},
	};

	static actions = {
		addCard: { label: (widget: { msg: MsgFn }) => widget.msg("Add card") },
		flip: { hidden: true, shortcut: "Space" },
		previous: { hidden: true, shortcut: "ArrowLeft" },
		next: { hidden: true, shortcut: "ArrowRight" },
		rateAgain: { hidden: true, shortcut: "1" },
		rateHard: { hidden: true, shortcut: "2" },
		rateGood: { hidden: true, shortcut: "3" },
		rateEasy: { hidden: true, shortcut: "4" },
	};

	static signals = {
		/** Share of the cards that the learner knows, 0 to 1: the share whose latest rating is Good or Easy. */
		score: {
			shape: "number" as const,
			label: { _: "Score", de: "Ergebnis" },
			description: { _: "Share of the cards rated Good or Easy, 0 to 1. Not saved: 0 after the page loads.", de: "Anteil der Karten mit Gut oder Leicht, 0 bis 1. Wird nicht gespeichert: 0 nach dem Laden der Seite." },
		},
		/** Whether the learner finished the deck: rated every card once, or with spaced repetition, learned every card. */
		complete: {
			shape: "boolean" as const,
			label: { _: "Finished", de: "Abgeschlossen" },
			description: { _: "Every card rated once, or with spaced repetition every card known. Not saved.", de: "Jede Karte einmal bewertet, mit verteilter Wiederholung jede Karte gewusst. Wird nicht gespeichert." },
		},
	};

	/** Which side learners see first: `front-to-back`, `back-to-front`, `mixed` (a random side per card) or `both` (every card twice, once from each side). Learners can change it for their session. */
	@property({ type: String, reflect: true, useDefault: true })
	accessor direction: Direction = "front-to-back";

	/** Whether the cards start in a random order. Learners can change it for their session. */
	@property({ type: Boolean, reflect: true, useDefault: true })
	accessor shuffle: boolean = false;

	/** Whether cards come back within the session until they are known (a Leitner queue), instead of one pass through the deck. */
	@property({ type: Boolean, attribute: "spaced-repetition", reflect: true, useDefault: true })
	accessor spacedRepetition: boolean = false;

	/** The learner's choices for the session, which override the authored settings. */
	@state() private accessor chosenDirection: Direction | undefined;
	@state() private accessor chosenShuffle: boolean | undefined;
	@state() private accessor revision: number = 0;
	@state() private accessor announcement: string = "";

	#session: StudySession<HTMLElement> | undefined;
	#score = signal(0);
	#complete = signal(false);

	/** The published signals that `static signals` declares. */
	signals = {
		score: computed(() => this.#score.get()),
		complete: computed(() => this.#complete.get()),
	};

	#shortcuts = new Shortcuts(this);

	#childObserver = new MutationObserver(() => {
		this.#session?.sync(this.cards);
		this.#changed();
	});

	connectedCallback(): void {
		super.connectedCallback();
		this.#childObserver.observe(this, { childList: true });
		for (const tag of [CARD, HINT]) void customElements.whenDefined(tag).then(() => this.#changed());
	}

	disconnectedCallback(): void {
		super.disconnectedCallback();
		this.#childObserver.disconnect();
	}

	/** The `<webwriter-flashcard>` children in document order. */
	get cards(): HTMLElement[] {
		return Array.from(this.children).filter((child): child is HTMLElement => child.localName === CARD);
	}

	private get prompt(): HTMLParagraphElement | undefined {
		const first: Element | undefined = Array.from(this.children).find(child => child.localName === "p" || child.localName === CARD);
		return first instanceof HTMLParagraphElement ? first : undefined;
	}

	private get hint(): HTMLElement | undefined {
		return Array.from(this.children).find((child): child is HTMLElement => child.localName === HINT);
	}

	private get effectiveDirection(): Direction {
		const direction: Direction = this.chosenDirection ?? this.direction;
		return DIRECTIONS.includes(direction) ? direction : "front-to-back";
	}

	/** @internal How a card shows itself. Undefined for an element that is not a card of this deck. */
	cardView(card: Element): CardView | undefined {
		const cards: HTMLElement[] = this.cards;
		const index: number = cards.indexOf(card as HTMLElement);
		if (index < 0) return undefined;
		if (this.editable) return { mode: "edit", index, count: cards.length };
		const current: StudyItem<HTMLElement> | undefined = this.#session?.current;
		return { mode: "study", active: current?.key === card, flipped: Boolean(this.#session?.flipped), reversed: Boolean(current?.reversed) };
	}

	protected willUpdate(changed: PropertyValues): void {
		super.willUpdate(changed);
		if (this.editable) {
			this.#session = undefined;
			this.chosenDirection = undefined;
			this.chosenShuffle = undefined;
		} else if (!this.#session || changed.has("direction") || changed.has("shuffle") || changed.has("spacedRepetition")) {
			if (changed.has("direction")) this.chosenDirection = undefined;
			if (changed.has("shuffle")) this.chosenShuffle = undefined;
			this.#start();
		}
		this.#publish();
	}

	protected updated(changed: PropertyValues): void {
		super.updated(changed);
		const prompt: HTMLParagraphElement | undefined = this.prompt;
		const hint: HTMLElement | undefined = this.hint;
		const cards: HTMLElement[] = this.cards;
		this.#assign("prompt", prompt ? [prompt] : []);
		this.#assign("hint", hint ? [hint] : []);
		this.#assign("cards", cards);
		const known: Set<Node> = new Set<Node>([...cards, ...(prompt ? [prompt] : []), ...(hint ? [hint] : [])]);
		this.#assign("other", Array.from(this.childNodes).filter((node): node is Element | Text =>
			!known.has(node) && (node instanceof Element || (node instanceof Text && node.data.trim() !== ""))));
		for (const card of cards) (card as HTMLElement & { requestUpdate?(): void }).requestUpdate?.();
		if (!this.editable) this.#pauseHiddenMedia();
	}

	#assign(name: string, nodes: (Element | Text)[]): void {
		const slot: HTMLSlotElement | null = this.renderRoot.querySelector<HTMLSlotElement>(`slot[name="${name}"]`);
		if (!slot) return;
		const assigned: Node[] = slot.assignedNodes();
		if (assigned.length !== nodes.length || assigned.some((node, index) => node !== nodes[index])) slot.assign(...nodes);
	}

	#start(): void {
		this.#session = new StudySession(this.cards, {
			direction: this.effectiveDirection,
			shuffle: this.chosenShuffle ?? this.shuffle,
			spaced: this.spacedRepetition,
		});
	}

	#changed(): void {
		this.revision++;
		this.#publish();
	}

	#publish(): void {
		this.#score.set(this.#session?.score ?? 0);
		this.#complete.set(this.#session?.complete ?? false);
	}

	/** The face element a learner sees now, or would see after flipping. */
	#face(item: StudyItem<HTMLElement> | undefined, flipped: boolean): Element | null {
		if (!item) return null;
		const back: boolean = item.reversed !== flipped;
		return item.key.querySelector(`:scope > webwriter-flashcard-${back ? "back" : "front"}`);
	}

	#pauseHiddenMedia(): void {
		const visible: Element | null = this.#face(this.#session?.current, Boolean(this.#session?.flipped));
		for (const media of this.querySelectorAll<HTMLMediaElement>("audio, video")) {
			if (!media.paused && !visible?.contains(media)) media.pause();
		}
	}

	#announceCard(): void {
		const session: StudySession<HTMLElement> | undefined = this.#session;
		if (!session) return;
		if (session.finished) {
			this.announcement = this.#resultText(session);
			return;
		}
		const item: StudyItem<HTMLElement> | undefined = session.current;
		const back: boolean = Boolean(item?.reversed) !== session.flipped;
		const face: Element | null = this.#face(item, session.flipped);
		const side: string = back ? this.msg("Back") : this.msg("Front");
		this.announcement = `${side}: ${face ? spokenText(face, this.msg("Audio")) : ""}`;
	}

	#resultText(session: StudySession<HTMLElement>): string {
		return this.msg(str`Known: ${session.known} of ${session.items.length}`);
	}

	/** Runs a change of the session; keeps the focus on a control that stays. */
	#act(change: (session: StudySession<HTMLElement>) => boolean | void): boolean {
		const session: StudySession<HTMLElement> | undefined = this.#session;
		if (this.editable || !session) return false;
		const focused: Element | null = this.renderRoot instanceof ShadowRoot ? this.renderRoot.activeElement : null;
		if (change(session) === false) return false;
		this.#announceCard();
		this.#changed();
		void this.updateComplete.then(() => {
			if (!focused || focused.isConnected && !focused.closest("[hidden]") && !(focused as HTMLButtonElement).disabled) return;
			const target: HTMLElement | undefined = [".flip", ".summary-actions button", ".stage"]
				.map(selector => this.renderRoot.querySelector<HTMLElement>(selector)).find(Boolean) ?? undefined;
			target?.focus();
		});
		return true;
	}

	/** Flips the current card. */
	flip(): boolean {
		return this.#act(session => {
			if (!session.current) return false;
			session.flip();
		});
	}

	/** Shows the next card. With spaced repetition, the current card goes to the end of the queue unrated. */
	next(): boolean {
		return this.#act(session => session.next());
	}

	/** Shows the previous card. Not available with spaced repetition. */
	previous(): boolean {
		return this.#act(session => session.previous());
	}

	/** Rates the current card after it was flipped and moves on. */
	rate(rating: Rating): boolean {
		return this.#act(session => {
			if (!session.current || !session.flipped) return false;
			session.rate(rating);
		});
	}

	rateAgain(): boolean {
		return this.rate("again");
	}

	rateHard(): boolean {
		return this.rate("hard");
	}

	rateGood(): boolean {
		return this.rate("good");
	}

	rateEasy(): boolean {
		return this.rate("easy");
	}

	/** Starts a round with the cards that are not known yet. */
	review(): boolean {
		return this.#act(session => session.review());
	}

	/** Starts the deck over: forgets the ratings of this session. */
	restart(): boolean {
		return this.#act(() => {
			this.#start();
		});
	}

	#choose(direction: Direction | undefined, shuffle: boolean | undefined): void {
		if (this.editable) return;
		this.chosenDirection = direction;
		this.chosenShuffle = shuffle;
		this.restart();
	}

	/** Adds an empty card after the last card (edit mode). */
	addCard(): void {
		if (!this.isConnected || !this.editable) return;
		const document: Document = this.ownerDocument;
		const card: HTMLElement = document.createElement(CARD);
		for (const side of ["front", "back"]) {
			const face: HTMLElement = document.createElement(`webwriter-flashcard-${side}`);
			face.append(document.createElement("p"));
			card.append(face);
		}
		const last: HTMLElement | undefined = this.cards.at(-1);
		transaction(this, () => (last ? last.after(card) : this.append(card)));
		this.placeCaret(card.querySelector("p")!);
	}

	/** @internal Moves a card one place earlier (-1) or later (1) among the cards (edit mode). */
	moveCard(card: HTMLElement, delta: -1 | 1): void {
		const cards: HTMLElement[] = this.cards;
		const index: number = cards.indexOf(card);
		const target: HTMLElement | undefined = cards[index + delta];
		if (!this.editable || index < 0 || !target) return;
		transaction(this, () => (delta < 0 ? target.before(card) : target.after(card)));
	}

	/** @internal Removes a card (edit mode). The last card stays. */
	removeCard(card: HTMLElement): void {
		if (!this.editable || !this.cards.includes(card) || this.cards.length < 2) return;
		transaction(this, () => card.remove());
	}

	#addPrompt = (): void => {
		if (!this.isConnected || !this.editable || this.prompt) return;
		const paragraph: HTMLParagraphElement = this.ownerDocument.createElement("p");
		transaction(this, () => this.prepend(paragraph));
		this.placeCaret(paragraph);
	};

	#addHint = (): void => {
		if (!this.isConnected || !this.editable || this.hint) return;
		const hint: HTMLElement = this.ownerDocument.createElement(HINT);
		const paragraph: HTMLParagraphElement = this.ownerDocument.createElement("p");
		hint.append(paragraph);
		const prompt: HTMLParagraphElement | undefined = this.prompt;
		transaction(this, () => (prompt ? prompt.after(hint) : this.prepend(hint)));
		this.placeCaret(paragraph);
	};

	/** A click on the card flips it, unless it was on a control or a link in the card, or selected text. */
	#stageClick = (event: MouseEvent): void => {
		if (event.button !== 0 || !this.#session?.current) return;
		const path: EventTarget[] = event.composedPath();
		const end: number = path.indexOf(this);
		if (path.slice(0, end < 0 ? path.length : end).some(node => node instanceof Element && node.matches(INTERACTIVE) && !node.classList.contains("stage"))) return;
		if (!(this.ownerDocument.getSelection()?.isCollapsed ?? true)) return;
		this.flip();
	};

	/** Enter on the focused card flips it, as a click does. */
	#stageKey = (event: KeyboardEvent): void => {
		if (event.key !== "Enter" || event.target !== event.currentTarget || event.repeat) return;
		event.preventDefault();
		this.flip();
	};

	render(): TemplateResult {
		void this.revision;
		return this.editable ? this.#renderEditor() : this.#renderStudy();
	}

	#renderEditor(): TemplateResult {
		const placeholder: string = `"${this.msg("Title or instructions (optional)")}"`;
		return html`<section class="deck editing" part="deck">
			<div class="header">
				<slot name="prompt" style=${`--ww-placeholder: ${placeholder}`}></slot>
				<slot name="hint"></slot>
				<div class="edit-actions edit-only" data-ww-capture-selection="false">
					${this.prompt ? nothing : html`<button type="button" @click=${this.#addPrompt}>${icon("add")}${this.msg("Add title")}</button>`}
					${this.hint ? nothing : html`<button type="button" @click=${this.#addHint}>${icon("hint")}${this.msg("Add hint")}</button>`}
				</div>
			</div>
			<p class="helper edit-only">${this.msg("Learners see one card at a time, flip it and rate how well they knew it. Try it in Preview.")}</p>
			<div class="card-list"><slot name="cards"></slot></div>
			<button type="button" class="add-card edit-only" data-ww-capture-selection="false" @click=${() => this.addCard()}>${icon("add")}${this.msg("Add card")}</button>
			<slot name="other"></slot>
		</section>`;
	}

	#renderStudy(): TemplateResult {
		const session: StudySession<HTMLElement> | undefined = this.#session;
		const total: number = session?.items.length ?? 0;
		const finished: boolean = !session || session.finished;
		const spaced: boolean = Boolean(session?.options.spaced);
		const back: boolean = Boolean(session?.current?.reversed) !== Boolean(session?.flipped);
		const position: string = spaced
			? this.msg(str`Cards left: ${session?.roundLength ?? 0}`)
			: this.msg(str`Card ${(session?.position ?? 0) + 1} of ${session?.roundLength ?? 0}`);
		const stageLabel: string = finished ? this.msg("Results") : `${position}, ${back ? this.msg("Back") : this.msg("Front")}`;
		return html`<section class="deck" part="deck">
			${this.prompt || this.hint ? html`<div class="header"><slot name="prompt"></slot><slot name="hint"></slot></div>` : nothing}
			<div class="stage" part="stage" id="stage" tabindex="0" role="group" aria-roledescription=${this.msg("Flashcard")}
				aria-label=${stageLabel} @click=${this.#stageClick} @keydown=${this.#stageKey}>
				<slot name="cards"></slot>
				${finished && session ? this.#renderSummary(session) : nothing}
			</div>
			${finished ? nothing : this.#renderControls(session!)}
			${total ? this.#renderNavigation(session!, position) : nothing}
			${this.#renderOptions()}
			<div class="visually-hidden" role="status">${this.announcement}</div>
		</section>`;
	}

	#renderControls(session: StudySession<HTMLElement>): TemplateResult {
		return html`<div class="controls" part="controls">
			<button type="button" class="flip" aria-controls="stage" aria-pressed=${session.flipped ? "true" : "false"}
				data-ww-shortcut="flip" @click=${() => this.flip()}>
				${icon("flip")}${this.msg("Flip card")} <kbd aria-hidden="true">${this.msg("Space")}</kbd>
			</button>
			<div class="ratings" role="group" aria-labelledby="rate-label" ?hidden=${!session.flipped}>
				<span class="rate-label" id="rate-label">${this.msg("How well did you know it?")}</span>
				${RATINGS.map((rating, index) => html`<button type="button" class="rate ${rating}"
					data-ww-shortcut=${`rate${rating[0].toUpperCase()}${rating.slice(1)}`} @click=${() => this.rate(rating)}>
					${ratingLabel(this, rating)} <kbd aria-hidden="true">${index + 1}</kbd>
				</button>`)}
			</div>
		</div>`;
	}

	#renderNavigation(session: StudySession<HTMLElement>, position: string): TemplateResult {
		const total: number = session.items.length;
		const last: Rating | undefined = session.ratingOf(session.current);
		const spaced: boolean = session.options.spaced;
		return html`<div class="navigation" part="navigation">
			${spaced ? html`<span></span>` : html`<button type="button" class="icon-button" ?disabled=${!session.canGoBack}
				aria-label=${this.msg("Previous card")} title=${this.msg("Previous card")} data-ww-shortcut="previous"
				@click=${() => this.previous()}>${icon("previous")}</button>`}
			<div class="progress">
				<span>${session.finished ? nothing : position}${last ? ` · ${this.msg(str`last rated ${ratingLabel(this, last)}`)}` : nothing}</span>
				<progress max=${total} .value=${session.known} aria-label=${this.msg("Known cards")}></progress>
				<span>${this.#resultText(session)}</span>
			</div>
			<button type="button" class="icon-button" ?disabled=${session.finished || (spaced && session.roundLength < 2)}
				aria-label=${spaced ? this.msg("Skip card") : this.msg("Next card")} title=${spaced ? this.msg("Skip card") : this.msg("Next card")}
				data-ww-shortcut="next" @click=${() => this.next()}>${icon("next")}</button>
		</div>`;
	}

	#renderSummary(session: StudySession<HTMLElement>): TemplateResult {
		const counts: Record<Rating, number> = session.counts();
		const open: number = session.unknown;
		return html`<div class="summary" part="summary">
			<p class="summary-title">${session.complete ? this.msg("Deck complete") : this.msg("End of the round")}</p>
			<p>${this.#resultText(session)}</p>
			<ul class="counts">${RATINGS.map(rating => html`<li>${ratingLabel(this, rating)}: ${counts[rating]}</li>`)}</ul>
			<div class="controls summary-actions">
				${open ? html`<button type="button" class="primary" @click=${() => this.review()}>${icon("review")}${this.msg(str`Review open cards (${open})`)}</button>` : nothing}
				<button type="button" @click=${() => this.restart()}>${icon("restart")}${this.msg("Start over")}</button>
			</div>
		</div>`;
	}

	#renderOptions(): TemplateResult {
		const shuffle: boolean = this.chosenShuffle ?? this.shuffle;
		return html`<div class="options" part="options">
			<label>${this.msg("Direction")}
				<select @change=${(event: Event) => this.#choose((event.currentTarget as HTMLSelectElement).value as Direction, this.chosenShuffle)}>
					${DIRECTIONS.map(value => html`<option value=${value} ?selected=${value === this.effectiveDirection}>${directionLabel(this, value)}</option>`)}
				</select>
			</label>
			<button type="button" aria-pressed=${shuffle ? "true" : "false"} @click=${() => this.#choose(this.chosenDirection, !shuffle)}>
				${icon("shuffle")}${this.msg("Shuffle")}
			</button>
			<button type="button" @click=${() => this.restart()}>${icon("restart")}${this.msg("Start over")}</button>
		</div>`;
	}
}
