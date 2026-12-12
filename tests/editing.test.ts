import "../src/widgets/webwriter-flashcards";
import "../src/widgets/webwriter-flashcard";
import "../src/widgets/webwriter-flashcard-front";
import "../src/widgets/webwriter-flashcard-back";
import "../src/widgets/webwriter-flashcard-hint";
import { readWidgetOption, widgetDeclarations } from "@webwriter/widget/widget-options";
import { assert, deckMarkup, key, mount, settle, setup, shadow, unmount, type Any } from "./helpers";

setup();

async function editDeck(markup: string = deckMarkup()): Promise<Any> {
	const root: HTMLElement = mount(markup, { edit: true });
	const element: Any = root.querySelector("webwriter-flashcards");
	await settle(element);
	return element;
}

const ids = (element: Any): string => element.cards.map((card: Element) => card.id).join();

describe("editing a deck", function () {
	afterEach(unmount);

	it("shows every card with both sides and no study controls", async function () {
		const element: Any = await editDeck();
		assert.isNull(shadow(element, ".flip"));
		assert.isNull(shadow(element, ".stage"));
		assert.deepEqual(shadow<HTMLSlotElement>(element, `slot[name="cards"]`)!.assignedElements().map(card => card.id), ["c1", "c2", "c3"]);
		for (const card of element.cards) {
			assert.notEqual(getComputedStyle(shadow(card, ".card")!).display, "none");
			assert.isFalse(shadow(card, ".side.back")!.inert);
			assert.ok(shadow(card, ".toolbar"), "each card has its controls");
		}
		assert.equal(shadow(element.cards[1], ".number")!.textContent, "Card 2");
		assert.equal(shadow(element.querySelector("webwriter-flashcard-back"), ".label")!.textContent, "Back");
	});

	it("adds a card with an empty front and back after the last card", async function () {
		const element: Any = await editDeck(deckMarkup(1, "", "<p>Title</p>") + "");
		element.append(document.createComment("kept"));
		await settle(element);
		await (shadow(element, ".add-card") as HTMLButtonElement).click();
		await settle(element);
		assert.lengthOf(element.cards, 2);
		const card: Element = element.cards[1];
		assert.equal(card.innerHTML, "<webwriter-flashcard-front><p></p></webwriter-flashcard-front><webwriter-flashcard-back><p></p></webwriter-flashcard-back>");
		assert.strictEqual(element.lastChild.nodeType, Node.COMMENT_NODE, "other children stay where they are");
	});

	it("moves cards and removes them, but keeps the last one", async function () {
		const element: Any = await editDeck();
		const [first, second, third] = element.cards;
		assert.isTrue((shadow(first, ".toolbar button") as HTMLButtonElement).disabled, "the first card cannot move up");
		(shadow(third, `.toolbar button[aria-label="Move card up"]`) as HTMLButtonElement).click();
		await settle(element);
		assert.equal(ids(element), "c1,c3,c2");
		(shadow(first, `.toolbar button[aria-label="Move card down"]`) as HTMLButtonElement).click();
		await settle(element);
		assert.equal(ids(element), "c3,c1,c2");
		assert.equal(shadow(first, ".number")!.textContent, "Card 2", "the numbers follow the order");
		for (const card of [second, third]) {
			(shadow(card, `.toolbar button[aria-label="Remove card"]`) as HTMLButtonElement).click();
			await settle(element);
		}
		assert.equal(ids(element), "c1");
		assert.isTrue((shadow(first, `.toolbar button[aria-label="Remove card"]`) as HTMLButtonElement).disabled);
		element.removeCard(first);
		assert.lengthOf(element.cards, 1);
	});

	it("adds a title and a hint to the deck, and a hint to a side", async function () {
		const element: Any = await editDeck(deckMarkup(1));
		(shadow(element, ".edit-actions button") as HTMLButtonElement).click();
		await settle(element);
		assert.equal(element.firstElementChild.localName, "p");
		(shadow(element, ".edit-actions button") as HTMLButtonElement).click();
		await settle(element);
		assert.equal(element.children[1].localName, "webwriter-flashcard-hint");
		assert.isNull(shadow(element, ".edit-actions button"), "nothing left to add");
		const front: Any = element.querySelector("webwriter-flashcard-front");
		(shadow(front, ".add-hint") as HTMLButtonElement).click();
		await settle(element);
		assert.equal(front.lastElementChild.localName, "webwriter-flashcard-hint");
		assert.isNull(shadow(front, ".add-hint"));
		const hint: Any = front.lastElementChild;
		(shadow(hint, `button[aria-label="Remove hint"]`) as HTMLButtonElement).click();
		await settle(element);
		assert.isNull(front.querySelector("webwriter-flashcard-hint"));
	});

	it("keeps and shows children it does not know", async function () {
		const element: Any = await editDeck(deckMarkup(1, "", "<p>Title</p><p>Extra</p>"));
		const other: HTMLSlotElement = shadow(element, `slot[name="other"]`)!;
		assert.deepEqual(other.assignedElements().map(node => node.textContent), ["Extra"]);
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
		const element: Any = await editDeck();
		const root: HTMLElement = element.parentElement;
		root.removeAttribute("contenteditable");
		await settle(element);
		assert.ok(shadow(element, ".flip"));
		assert.strictEqual(element.signals.score.get(), 0);
		root.setAttribute("contenteditable", "");
		await settle(element);
		assert.isNull(shadow(element, ".flip"));
	});
});

mocha.run();
