/// <reference types="mocha" />
import "mocha/mocha.js";
import { getMochaConfig } from "@webwriter/build/test";

// The widgets are loosely typed here: the tests read their shadow DOM and members by name.
// eslint-disable-next-line @typescript-eslint/no-explicit-any
export type Any = any;

export { assert } from "chai";

export function setup(): void {
	mocha.setup(getMochaConfig());
}

const mounted: HTMLElement[] = [];

export const wait = (ms: number): Promise<void> => new Promise<void>(resolve => setTimeout(resolve, ms));

export async function until<T>(fn: () => T, message: string, timeout: number = 5000): Promise<NonNullable<T>> {
	const end: number = performance.now() + timeout;
	for (;;) {
		const value: T = fn();
		if (value) return value as NonNullable<T>;
		if (performance.now() > end) throw new Error("timeout: " + message);
		await wait(20);
	}
}

/** Mounts markup in a fresh container; `edit` puts it in edit mode, as WebWriter does with `contenteditable`. */
export function mount(markup: string, { edit = false, lang = "en" }: { edit?: boolean; lang?: string } = {}): HTMLElement {
	const host: HTMLElement = document.body.appendChild(document.createElement("div"));
	host.lang = lang;
	host.style.inlineSize = "640px";
	if (edit) host.setAttribute("contenteditable", "");
	host.setHTMLUnsafe(markup);
	mounted.push(host);
	return host;
}

export function unmount(): void {
	while (mounted.length) mounted.pop()!.remove();
}

/** Waits until an element and its descendant widgets have rendered. */
export async function settle(root: Element): Promise<void> {
	const widgets: Element[] = [root, ...root.querySelectorAll("*")].filter(element => element.localName.startsWith("webwriter-"));
	for (const widget of widgets) await customElements.whenDefined(widget.localName);
	for (let round = 0; round < 3; round++) {
		await Promise.all(widgets.map(widget => (widget as Any).updateComplete));
		await new Promise<void>(resolve => requestAnimationFrame(() => resolve()));
	}
}

export const key = (target: Element, name: string): boolean =>
	target.dispatchEvent(new KeyboardEvent("keydown", { key: name, code: name === " " ? "Space" : undefined, bubbles: true, composed: true, cancelable: true }));

export const shadow = <T extends Element = HTMLElement>(element: Element, selector: string): T | null =>
	element.shadowRoot!.querySelector<T>(selector);

export const shadowAll = <T extends Element = HTMLElement>(element: Element, selector: string): T[] =>
	Array.from(element.shadowRoot!.querySelectorAll<T>(selector));

/** A deck with `count` text cards: the fronts read "Q1", "Q2", ..., the backs "A1", "A2", .... */
export function deckMarkup(count: number = 3, attributes: string = "", extra: string = ""): string {
	const cards: string = Array.from({ length: count }, (_, index) => `<webwriter-flashcard id="c${index + 1}">
		<webwriter-flashcard-front><p>Q${index + 1}</p></webwriter-flashcard-front>
		<webwriter-flashcard-back><p>A${index + 1}</p></webwriter-flashcard-back>
	</webwriter-flashcard>`).join("");
	return `<webwriter-flashcards ${attributes}>${extra}${cards}</webwriter-flashcards>`;
}

/** The card that the deck shows, and the side a learner sees. */
export function visible(deck: Any): { card: string | undefined; side: "front" | "back" | undefined } {
	const card: Any = deck.cards.find((candidate: Any) => {
		const element: HTMLElement | null = shadow(candidate, ".card");
		return element && getComputedStyle(element).display !== "none";
	});
	if (!card) return { card: undefined, side: undefined };
	const front: HTMLElement = shadow(card, ".side.front")!;
	return { card: card.id, side: front.inert ? "back" : "front" };
}

// Mocha runs on screen. Enable the actual print rules just for the synchronous style checks.
export function withPrintStyles(host: Element, check: () => void): void {
	const rules = new Set<CSSMediaRule>();
	for (const widget of [host, ...host.querySelectorAll("*")]) {
		for (const sheet of widget.shadowRoot?.adoptedStyleSheets ?? []) {
			for (const rule of sheet.cssRules) {
				if (rule instanceof CSSMediaRule && rule.conditionText === "print") rules.add(rule);
			}
		}
	}
	if (!rules.size) throw new Error("Missing native print styles");
	try {
		for (const rule of rules) rule.media.appendMedium("screen");
		check();
	} finally {
		for (const rule of rules) rule.media.deleteMedium("screen");
	}
}
