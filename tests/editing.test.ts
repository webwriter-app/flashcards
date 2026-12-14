import "../src/widgets/webwriter-flashcards";
import "../src/widgets/webwriter-flashcard";
import "../src/widgets/webwriter-flashcard-front";
import "../src/widgets/webwriter-flashcard-back";
import "../src/widgets/webwriter-flashcard-hint";
import { readWidgetOption, widgetDeclarations } from "@webwriter/widget/widget-options";
import { assert, deckMarkup, key, mount, settle, setup, shadow, unmount, until, visible, type Any } from "./helpers";

setup();

async function editDeck(markup: string = deckMarkup()): Promise<Any> {
	const root: HTMLElement = mount(markup, { edit: true });
	const element: Any = root.querySelector("webwriter-flashcards");
	await settle(element);
	return element;
}

const ids = (element: Any): string => element.cards.map((card: Element) => card.id).join();

async function click(element: Any, selector: string): Promise<void> {
	shadow<HTMLButtonElement>(element, selector)!.click();
	await settle(element);
}

describe("editing a deck", function () {
	afterEach(unmount);

	it("shows authoring controls when the deck is selected, focused, or has the text caret", async function () {
		const selection = document.getSelection()!;
		selection.removeAllRanges();
		const element: Any = await editDeck();
		const front = element.cards[0].querySelector("webwriter-flashcard-front");
		const flip = shadow<HTMLButtonElement>(element, ".flip")!;
		const actions = [shadow(element, ".add-card")!, shadow(element, ".edit-actions")!, shadow(front, ".add-hint")!];
		const visibility = () => actions.map(action => getComputedStyle(action).visibility);
		assert.deepEqual(visibility(), ["hidden", "hidden", "hidden"]);
		assert.equal(getComputedStyle(flip).visibility, "visible");
		assert.equal(getComputedStyle(shadow(front, "slot")!).getPropertyValue("--ww-placeholder").trim(), '""');

		element.selectionStates.add("ww-element-selected");
		assert.deepEqual(visibility(), ["visible", "visible", "visible"]);
		assert.equal(getComputedStyle(shadow(front, "slot")!).getPropertyValue("--ww-placeholder").trim(), '"Front"');
		element.selectionStates.delete("ww-element-selected");

		flip.focus();
		assert.deepEqual(visibility(), ["visible", "visible", "visible"]);
		flip.blur();
		selection.collapse(front.querySelector("p").firstChild, 0);
		await until(() => visibility().every(value => value === "visible"), "reveal authoring controls for a caret in the card");
		selection.removeAllRanges();
		await until(() => visibility().every(value => value === "hidden"), "hide authoring controls after leaving the deck");
	});

	it("shows one editable face with the reading layout and browses cards in document order", async function () {
		const element: Any = await editDeck(deckMarkup(3, 'direction="back-to-front" shuffle'));
		const original: string = element.innerHTML;
		const stage = shadow(element, ".stage")!;
		const front = element.cards[0].querySelector("webwriter-flashcard-front p");
		assert.ok(shadow(element, ".flip"));
		assert.isNull(shadow(element, ".ratings"));
		assert.deepEqual(shadow<HTMLSlotElement>(element, `slot[name="cards"]`)!.assignedElements().map(card => card.id), ["c1", "c2", "c3"]);
		assert.deepEqual(visible(element), { card: "c1", side: "front" });
		assert.strictEqual(getComputedStyle(shadow(element.cards[1], ".card")!).display, "none");
		assert.isTrue(shadow(element.cards[0], ".side.back")!.inert);
		assert.isTrue(front.isContentEditable);
		front.click();
		key(front, " ");
		key(front, "ArrowRight");
		await settle(element);
		assert.deepEqual(visible(element), { card: "c1", side: "front" }, "text input does not act on the deck");
		await click(element, ".flip");
		assert.deepEqual(visible(element), { card: "c1", side: "back" });
		assert.equal(stage.getAttribute("aria-label"), "Card 1 of 3, Back");
		await click(element, '[aria-label="Next card"]');
		assert.deepEqual(visible(element), { card: "c2", side: "front" });
		const next = shadow<HTMLButtonElement>(element, '[aria-label="Next card"]')!;
		next.focus();
		await click(element, '[aria-label="Next card"]');
		assert.isTrue(next.disabled);
		assert.strictEqual(element.shadowRoot.activeElement, shadow(element, ".flip"), "keyboard focus stays in the deck at the end");
		await click(element, '[aria-label="Previous card"]');
		await click(element, '[aria-label="Previous card"]');
		assert.deepEqual(visible(element), { card: "c1", side: "front" });
		assert.strictEqual(element.innerHTML, original, "navigation does not change authored HTML");
		assert.strictEqual(element.signals.score.get(), 0);
		assert.isFalse(element.signals.complete.get());
	});

	it("routes frame clicks to the card and text clicks to the authored paragraph", async function () {
		const element: Any = await editDeck();
		const card: HTMLElement = element.cards[0];
		const front = card.querySelector("webwriter-flashcard-front")!;
		const text = front.querySelector("p")!;
		const surface = shadow(card, ".side.front")!;
		assert.equal(getComputedStyle(shadow(front, ".label")!).pointerEvents, "none");
		assert.equal(getComputedStyle(text).pointerEvents, "auto");
		assert.isNull(surface.querySelector(":scope > slot"), "frame padding stays outside the authored slot");
		assert.isNull(surface.closest('[data-ww-capture-selection="false"]'));
		const labelBox = shadow(front, ".label")!.getBoundingClientRect();
		assert.strictEqual(card.shadowRoot!.elementFromPoint(labelBox.left + 5, labelBox.top + 5), surface);
		const textBox = text.getBoundingClientRect();
		assert.strictEqual(document.elementFromPoint(textBox.left + textBox.width / 2, textBox.top + 5), text);
	});

	it("adds a card with an empty front and back after the last card", async function () {
		const element: Any = await editDeck(deckMarkup(1, "", "<p>Title</p>") + "");
		element.append(document.createComment("kept"));
		await settle(element);
		await click(element, ".add-card");
		assert.lengthOf(element.cards, 2);
		const card: Element = element.cards[1];
		assert.equal(card.innerHTML, "<webwriter-flashcard-front><p></p></webwriter-flashcard-front><webwriter-flashcard-back><p></p></webwriter-flashcard-back>");
		assert.notEqual(getComputedStyle(shadow(card, ".card")!).display, "none", "the new card is ready to edit");
		assert.isFalse(shadow(card, ".side.front")!.inert);
		assert.strictEqual(element.lastChild.nodeType, Node.COMMENT_NODE, "other children stay where they are");
	});

	it("moves cards and removes them, but keeps the last one", async function () {
		const element: Any = await editDeck();
		const moveUp = '[aria-label="Move card up"]';
		const moveDown = '[aria-label="Move card down"]';
		const remove = '[aria-label="Remove card"]';
		assert.isTrue(shadow<HTMLButtonElement>(element, moveUp)!.disabled);
		await click(element, '[aria-label="Next card"]');
		await click(element, ".flip");
		await click(element, moveUp);
		assert.equal(ids(element), "c2,c1,c3");
		assert.deepEqual(visible(element), { card: "c2", side: "back" }, "moving keeps the same face visible");
		await click(element, moveDown);
		assert.equal(ids(element), "c1,c2,c3");
		await click(element, remove);
		assert.deepEqual(visible(element), { card: "c3", side: "front" });
		await click(element, remove);
		assert.deepEqual(visible(element), { card: "c1", side: "front" });
		assert.isTrue(shadow<HTMLButtonElement>(element, remove)!.disabled);
		element.removeCard(element.cards[0]);
		assert.lengthOf(element.cards, 1);
	});

	it("adds a deck title and allows hints on card faces", async function () {
		const element: Any = await editDeck(deckMarkup(1));
		await click(element, ".add-title");
		assert.equal(element.firstElementChild.localName, "p");
		assert.isNull(shadow(element, ".add-title"));
		assert.isNull(shadow(element, '[aria-label="Add hint"]'));
		assert.isNull(element.querySelector(":scope > webwriter-flashcard-hint"));
		const front: Any = element.querySelector("webwriter-flashcard-front");
		(shadow(front, ".add-hint") as HTMLButtonElement).click();
		await settle(element);
		assert.equal(front.lastElementChild.localName, "webwriter-flashcard-hint");
		assert.isNull(shadow(front, ".add-hint"));
		const hint: Any = front.lastElementChild;
		assert.isTrue(shadow(hint, ".content")!.matches(":popover-open"), "the added side hint opens for editing");
		(shadow(hint, `button[aria-label="Remove hint"]`) as HTMLButtonElement).click();
		await settle(element);
		assert.isNull(front.querySelector("webwriter-flashcard-hint"));
	});

	it("keeps authored edits when flipping and reacts when the visible card is removed externally", async function () {
		const element: Any = await editDeck();
		const first = element.cards[0];
		await click(element, ".flip");
		const answer = first.querySelector("webwriter-flashcard-back p");
		answer.textContent = "Revised answer";
		await click(element, '[aria-label="Next card"]');
		element.cards[1].remove();
		await settle(element);
		assert.deepEqual(visible(element), { card: "c1", side: "front" });
		await click(element, ".flip");
		assert.strictEqual(first.querySelector("webwriter-flashcard-back p"), answer);
		assert.equal(answer.textContent, "Revised answer");
	});

	it("keeps and shows children it does not know", async function () {
		const element: Any = await editDeck(deckMarkup(1, "", "<p>Title</p><p>Extra</p>"));
		const other: HTMLSlotElement = shadow(element, `slot[name="other"]`)!;
		assert.deepEqual(other.assignedElements().map(node => node.textContent), ["Extra"]);
	});

	it("fits the editing controls at a narrow width and shows both faces on paper", async function () {
		const element: Any = await editDeck();
		element.parentElement.style.inlineSize = "300px";
		assert.isAtMost(element.scrollWidth, element.clientWidth);
		assert.isNull(shadow(element, '[part~="options"]'), "the editor does not need a floating options panel");
		const add = shadow(element, 'button[aria-label="Add card"]')!;
		const next = shadow(element, 'button[aria-label="Next card"]')!;
		assert.isEmpty(add.textContent!.trim(), "Add card is an icon button");
		assert.closeTo(add.getBoundingClientRect().right, next.getBoundingClientRect().right, 1);
		assert.isBelow(add.getBoundingClientRect().bottom, next.getBoundingClientRect().top);
		for (const card of element.cards) card.classList.add("ww-beforeprint");
		element.classList.add("ww-beforeprint");
		for (const card of element.cards) {
			assert.notEqual(getComputedStyle(shadow(card, ".card")!).display, "none");
			assert.equal(getComputedStyle(shadow(card, ".side.back")!).visibility, "visible");
		}
		assert.equal(getComputedStyle(shadow(element, ".edit-actions")!).display, "none");
	});

	it("declares its settings for the drawer and keeps keys to the editor", async function () {
		const element: Any = await editDeck();
		const options: Any = widgetDeclarations(element, "options");
		assert.deepEqual(Object.keys(options), ["direction", "shuffle", "spacedRepetition"]);
		assert.deepEqual(options.direction.options.map((option: Any) => option.value), ["front-to-back", "back-to-front", "mixed", "both"]);
		assert.equal(readWidgetOption(element, "direction", options.direction, "en").value, "front-to-back");
		assert.equal(readWidgetOption(element, "spacedRepetition", options.spacedRepetition, "en").attribute, "spaced-repetition");
		const actions: Any = widgetDeclarations(element, "actions");
		assert.isNotTrue(actions.addCard.hidden);
		assert.isTrue(actions.flip.hidden);
		assert.isFalse(element.flip(), "study actions do nothing in edit mode");
		key(element.cards[0].querySelector("p"), " ");
		await settle(element);
		assert.lengthOf(element.cards, 3);
	});

	it("starts a fresh session when the author previews the deck", async function () {
		const markup = deckMarkup(3, 'direction="back-to-front"')
			.replace("<p>A2</p>", "<p>A2</p><webwriter-flashcard-hint><p>Hint</p></webwriter-flashcard-hint>");
		const element: Any = await editDeck(markup);
		const hint = element.querySelector("webwriter-flashcard-hint");
		assert.isFalse(shadow(hint, ".content")!.matches(":popover-open"));
		await click(element, '[aria-label="Next card"]');
		await click(element, ".flip");
		shadow<HTMLButtonElement>(hint, ".toggle")!.click();
		await settle(element);
		assert.isTrue(shadow(hint, ".content")!.matches(":popover-open"));
		const root: HTMLElement = element.parentElement;
		root.removeAttribute("contenteditable");
		await settle(element);
		assert.deepEqual(visible(element), { card: "c1", side: "back" });
		assert.isFalse(shadow(hint, ".content")!.matches(":popover-open"), "the learner starts with the hint closed");
		assert.strictEqual(element.signals.score.get(), 0);
		root.setAttribute("contenteditable", "");
		await settle(element);
		assert.deepEqual(visible(element), { card: "c2", side: "back" });
	});
});

mocha.run();
