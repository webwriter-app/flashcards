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
export type CardView = { active: boolean; flipped: boolean; reversed: boolean };

const CARD: string = "webwriter-flashcard";
const HINT = "webwriter-flashcard-hint";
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
 * Children, in this order: an optional `<p>` as title or instructions, then one or more `<webwriter-flashcard>`.
 * A deck-level hint from an older deck is displayed as ordinary text. No `slot` attributes are needed.
 *
 * Keys: Space (or Enter on the card) flips the card, the arrow keys move to the previous and next card, 1 to 4 rate it.
 *
 * @slot prompt - The first direct `<p>` child: a title or instructions.
 * @slot hint - Legacy deck-level hint content, displayed as ordinary text.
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
	#editCard: HTMLElement | undefined;
	#editFlipped = false;
	#internals = this.attachInternals();
	#selectionDocument: Document | undefined;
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
		this.#observeSelection(this.editable ? this.ownerDocument : undefined);
		for (const tag of [CARD, HINT]) void customElements.whenDefined(tag).then(() => this.#changed());
	}

	disconnectedCallback(): void {
		super.disconnectedCallback();
		this.#childObserver.disconnect();
		this.#observeSelection(undefined);
	}

	/** @internal WebWriter's widget selection states. */
	get selectionStates(): CustomStateSet {
		return this.#internals.states;
	}

	#observeSelection(document: Document | undefined): void {
		if (this.#selectionDocument === document) return;
		this.#selectionDocument?.removeEventListener("selectionchange", this.#syncSelection);
		this.#selectionDocument = document;
		document?.addEventListener("selectionchange", this.#syncSelection);
		this.#syncSelection();
	}

	#syncSelection = (): void => {
		const selection = this.#selectionDocument?.getSelection();
		if (selection && (this.contains(selection.anchorNode) || this.contains(selection.focusNode))) {
			this.selectionStates?.add("flashcards-selection-within");
		} else {
			this.selectionStates?.delete("flashcards-selection-within");
		}
	};

	/** The `<webwriter-flashcard>` children in document order. */
	get cards(): HTMLElement[] {
		return Array.from(this.children).filter((child): child is HTMLElement => child.localName === CARD);
	}

	private get prompt(): HTMLParagraphElement | undefined {
		const first: Element | undefined = Array.from(this.children).find(child => child.localName === "p" || child.localName === CARD);
		return first instanceof HTMLParagraphElement ? first : undefined;
	}

	private get legacyHint(): HTMLElement | undefined {
		return Array.from(this.children).find((child): child is HTMLElement => child.localName === HINT);
	}

	private get effectiveDirection(): Direction {
		const direction: Direction = this.chosenDirection ?? this.direction;
		return DIRECTIONS.includes(direction) ? direction : "front-to-back";
	}

	/** @internal How a card shows itself. Undefined for an element that is not a card of this deck. */
	cardView(card: Element): CardView | undefined {
		if (card.parentElement !== this || card.localName !== CARD) return undefined;
		if (this.editable) return { active: this.#editCard === card, flipped: this.#editFlipped, reversed: false };
		const current: StudyItem<HTMLElement> | undefined = this.#session?.current;
		return { active: current?.key === card, flipped: Boolean(this.#session?.flipped), reversed: Boolean(current?.reversed) };
	}

	protected willUpdate(changed: PropertyValues): void {
		super.willUpdate(changed);
		this.#observeSelection(this.isConnected && this.editable ? this.ownerDocument : undefined);
		if (this.editable) {
			this.#session = undefined;
			this.chosenDirection = undefined;
			this.chosenShuffle = undefined;
			if (this.#editCard?.parentElement !== this) {
				this.#editCard = this.cards[0];
				this.#editFlipped = false;
			}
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
		const hint: HTMLElement | undefined = this.legacyHint;
		const cards: HTMLElement[] = this.cards;
		this.#assign("prompt", prompt ? [prompt] : []);
		this.#assign("hint", hint ? [hint] : []);
		this.#assign("cards", cards);
		const known: Set<Node> = new Set<Node>([...cards, ...(prompt ? [prompt] : []), ...(hint ? [hint] : [])]);
		this.#assign("other", Array.from(this.childNodes).filter((node): node is Element | Text =>
			!known.has(node) && (node instanceof Element || (node instanceof Text && node.data.trim() !== ""))));
		for (const card of cards) (card as HTMLElement & { requestUpdate?(): void }).requestUpdate?.();
		const current = this.#session?.current;
		const visible = this.editable
			? this.#face(this.#editCard, this.#editFlipped)
			: this.#face(current?.key, Boolean(current?.reversed) !== Boolean(this.#session?.flipped));
		this.#pauseHiddenMedia(visible);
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

	#face(card: HTMLElement | undefined, back: boolean): Element | null {
		return card?.querySelector(`:scope > webwriter-flashcard-${back ? "back" : "front"}`) ?? null;
	}

	#pauseHiddenMedia(visible: Element | null): void {
		for (const media of this.querySelectorAll<HTMLMediaElement>("audio, video")) {
			if (this.editable && !media.closest(CARD)) continue;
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
		const face: Element | null = this.#face(item?.key, back);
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
		if (change(session) === false) return false;
		this.#announceCard();
		this.#changed();
		this.#keepControlFocus();
		return true;
	}

	#keepControlFocus(): void {
		const focused: Element | null | undefined = this.shadowRoot?.activeElement;
		if (!focused) return;
		void this.updateComplete.then(() => {
			if (focused.isConnected && !focused.closest("[hidden]") && !focused.matches(":disabled")) return;
			if (this.shadowRoot?.activeElement && this.shadowRoot.activeElement !== focused) return;
			const target: HTMLElement | undefined = [".flip", ".summary-actions button", ".stage"]
				.map(selector => this.renderRoot.querySelector<HTMLElement>(selector)).find(Boolean) ?? undefined;
			target?.focus();
		});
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

	#selectEditCard(card: HTMLElement): void {
		if (!this.editable || card.parentElement !== this) return;
		this.#editCard = card;
		this.#editFlipped = false;
		this.requestUpdate();
	}

	#stepEditCard(delta: -1 | 1): void {
		const cards = this.cards;
		const index = this.#editCard ? cards.indexOf(this.#editCard) : -1;
		const target = index < 0 ? undefined : cards[index + delta];
		if (!target) return;
		this.#selectEditCard(target);
		this.#keepControlFocus();
	}

	#flipVisibleCard = (): void => {
		if (!this.editable) {
			this.flip();
		} else if (this.#editCard?.parentElement === this) {
			this.#editFlipped = !this.#editFlipped;
			this.requestUpdate();
		}
	};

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
		this.#selectEditCard(card);
		this.placeCaret(card.querySelector("p")!);
	}

	/** @internal Moves a card one place earlier (-1) or later (1) among the cards (edit mode). */
	moveCard(card: HTMLElement, delta: -1 | 1): void {
		const cards: HTMLElement[] = this.cards;
		const index: number = cards.indexOf(card);
		const target: HTMLElement | undefined = cards[index + delta];
		if (!this.editable || index < 0 || !target) return;
		transaction(this, () => (delta < 0 ? target.before(card) : target.after(card)));
		this.requestUpdate();
		this.#keepControlFocus();
	}

	/** @internal Removes a card (edit mode). The last card stays. */
	removeCard(card: HTMLElement): void {
		const cards = this.cards;
		const index = cards.indexOf(card);
		if (!this.editable || index < 0 || cards.length < 2) return;
		transaction(this, () => card.remove());
		if (card === this.#editCard) this.#selectEditCard(cards[index + 1] ?? cards[index - 1]);
		this.#keepControlFocus();
	}

	#addPrompt = (): void => {
		if (!this.isConnected || !this.editable || this.prompt) return;
		const paragraph: HTMLParagraphElement = this.ownerDocument.createElement("p");
		transaction(this, () => this.prepend(paragraph));
		this.placeCaret(paragraph);
	};

	/** A click on the card flips it, unless it was on a control or a link in the card, or selected text. */
	#stageClick = (event: MouseEvent): void => {
		if (this.editable || event.button !== 0 || !this.#session?.current) return;
		const path: EventTarget[] = event.composedPath();
		const end: number = path.indexOf(this);
		if (path.slice(0, end < 0 ? path.length : end).some(node => node instanceof Element && node.matches(INTERACTIVE) && !node.classList.contains("stage"))) return;
		if (!(this.ownerDocument.getSelection()?.isCollapsed ?? true)) return;
		this.flip();
	};

	/** Enter on the focused card flips it, as a click does. */
	#stageKey = (event: KeyboardEvent): void => {
		if (this.editable || event.key !== "Enter" || event.target !== event.currentTarget || event.repeat) return;
		event.preventDefault();
		this.flip();
	};

	render(): TemplateResult {
		void this.revision;
		const editing: boolean = this.editable;
		const session: StudySession<HTMLElement> | undefined = this.#session;
		const cards: HTMLElement[] = this.cards;
		const editIndex: number = this.#editCard ? cards.indexOf(this.#editCard) : -1;
		const total: number = editing ? cards.length : session?.items.length ?? 0;
		const finished: boolean = !editing && (!session || session.finished);
		const spaced: boolean = Boolean(session?.options.spaced);
		const flipped: boolean = editing ? this.#editFlipped : Boolean(session?.flipped);
		const back: boolean = Boolean(session?.current?.reversed) !== flipped;
		const positionIndex: number = editing ? editIndex : session?.position ?? 0;
		const roundLength: number = editing ? total : session?.roundLength ?? 0;
		const position: string = spaced
			? this.msg(str`Cards left: ${roundLength}`)
			: this.msg(str`Card ${positionIndex + 1} of ${roundLength}`);
		const stageLabel: string = finished ? this.msg("Results")
			: total ? `${position}, ${back ? this.msg("Back") : this.msg("Front")}` : this.msg("Flashcard");
		return html`<section class="deck" part="deck">
			<div class="header" ?hidden=${!this.prompt && !this.legacyHint}>
				<slot name="prompt" style=${editing ? `--ww-placeholder: var(--flashcards-placeholder-override, "${this.msg("Title or instructions (optional)")}")` : nothing}></slot>
				<slot name="hint"></slot>
			</div>
			<div class="stage" part="stage" id="stage" tabindex=${editing && total ? nothing : "0"} role="group" aria-roledescription=${this.msg("Flashcard")}
				aria-label=${stageLabel} @click=${this.#stageClick} @keydown=${this.#stageKey}>
				<slot name="cards"></slot>
				${finished && session ? this.#renderSummary(session) : nothing}
			</div>
			${editing || (!finished && total) ? this.#renderControls(flipped, editing, total > 0) : nothing}
			${total ? this.#renderNavigation(position, editIndex, total, session) : nothing}
			${editing ? this.#renderEditActions(editIndex, total) : this.#renderOptions()}
			${editing ? html`<slot name="other"></slot>` : nothing}
			<div class="visually-hidden" role="status">${editing ? stageLabel : this.announcement}</div>
		</section>`;
	}

	#renderControls(flipped: boolean, editing: boolean, hasCard: boolean): TemplateResult {
		return html`<div class=${editing ? "controls editing" : "controls"} part="controls" data-ww-capture-selection=${editing ? "false" : nothing}>
			${hasCard ? html`<button type="button" class="flip" aria-controls="stage" aria-pressed=${flipped ? "true" : "false"}
				data-ww-shortcut=${editing ? nothing : "flip"} @click=${this.#flipVisibleCard}>
				${icon("flip")}${this.msg("Flip card")} ${editing ? nothing : html`<kbd aria-hidden="true">${this.msg("Space")}</kbd>`}
			</button>` : nothing}
			${editing ? html`<button type="button" class="add-card icon-button edit-only" aria-label=${this.msg("Add card")}
				title=${this.msg("Add card")} @click=${() => this.addCard()}>${icon("add")}</button>`
			: html`<div class="ratings" role="group" aria-labelledby="rate-label" ?hidden=${!flipped}>
				<span class="rate-label" id="rate-label">${this.msg("How well did you know it?")}</span>
				${RATINGS.map((rating, index) => html`<button type="button" class="rate ${rating}"
					data-ww-shortcut=${`rate${rating[0].toUpperCase()}${rating.slice(1)}`} @click=${() => this.rate(rating)}>
					${ratingLabel(this, rating)} <kbd aria-hidden="true">${index + 1}</kbd>
				</button>`)}
			</div>`}
		</div>`;
	}

	#renderNavigation(position: string, editIndex: number, total: number, session?: StudySession<HTMLElement>): TemplateResult {
		const last: Rating | undefined = session?.ratingOf(session.current);
		const spaced: boolean = Boolean(session?.options.spaced);
		const nextDisabled: boolean = session
			? session.finished || (spaced && session.roundLength < 2)
			: editIndex >= total - 1;
		return html`<div class="navigation" part="navigation" data-ww-capture-selection=${session ? nothing : "false"}>
			${spaced ? html`<span></span>` : html`<button type="button" class="icon-button" ?disabled=${session ? !session.canGoBack : editIndex <= 0}
				aria-label=${this.msg("Previous card")} title=${this.msg("Previous card")} data-ww-shortcut=${session ? "previous" : nothing}
				@click=${() => session ? this.previous() : this.#stepEditCard(-1)}>${icon("previous")}</button>`}
			<div class="progress">
				<span>${session?.finished ? nothing : position}${last ? ` · ${this.msg(str`last rated ${ratingLabel(this, last)}`)}` : nothing}</span>
				${session ? html`<progress max=${total} .value=${session.known} aria-label=${this.msg("Known cards")}></progress>
					<span>${this.#resultText(session)}</span>` : nothing}
			</div>
			<button type="button" class="icon-button" ?disabled=${nextDisabled}
				aria-label=${spaced ? this.msg("Skip card") : this.msg("Next card")} title=${spaced ? this.msg("Skip card") : this.msg("Next card")}
				data-ww-shortcut=${session ? "next" : nothing} @click=${() => session ? this.next() : this.#stepEditCard(1)}>${icon("next")}</button>
		</div>`;
	}

	#renderEditActions(index: number, total: number): TemplateResult {
		return html`<div class="edit-actions edit-only" data-ww-capture-selection="false">
			${this.prompt ? nothing : html`<button type="button" class="add-title quiet" @click=${this.#addPrompt}>${icon("add")}${this.msg("Add title")}</button>`}
			${total ? html`<button type="button" class="icon-button quiet" ?disabled=${index <= 0}
				aria-label=${this.msg("Move card up")} title=${this.msg("Move card up")}
				@click=${() => this.#editCard && this.moveCard(this.#editCard, -1)}>${icon("up")}</button>
			<button type="button" class="icon-button quiet" ?disabled=${index >= total - 1}
				aria-label=${this.msg("Move card down")} title=${this.msg("Move card down")}
				@click=${() => this.#editCard && this.moveCard(this.#editCard, 1)}>${icon("down")}</button>
			<button type="button" class="icon-button quiet" ?disabled=${total < 2}
				aria-label=${this.msg("Remove card")} title=${this.msg("Remove card")}
				@click=${() => this.#editCard && this.removeCard(this.#editCard)}>${icon("remove")}</button>` : nothing}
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
