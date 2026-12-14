import "../src/widgets/webwriter-flashcards";
import "../src/widgets/webwriter-flashcard";
import "../src/widgets/webwriter-flashcard-front";
import "../src/widgets/webwriter-flashcard-back";
import "../src/widgets/webwriter-flashcard-hint";
import { assert, deckMarkup, key, mount, settle, setup, shadow, shadowAll, unmount, until, visible, type Any } from "./helpers";

setup();

async function deck(markup: string = deckMarkup(), options: { lang?: string } = {}): Promise<Any> {
	const root: HTMLElement = mount(markup, options);
	const element: Any = root.querySelector("webwriter-flashcards");
	await settle(element);
	return element;
}

async function press(element: Any, name: string, target: Element = shadow(element, ".stage")!): Promise<void> {
	key(target, name);
	await settle(element);
}

async function click(element: Any, selector: string): Promise<void> {
	const button: HTMLElement | null = shadow(element, selector);
	assert.ok(button, selector);
	button!.click();
	await settle(element);
}

describe("studying a deck", function () {
	afterEach(unmount);

	it("shows the first card from the front, and the flip button turns it over", async function () {
		const element: Any = await deck();
		assert.deepEqual(visible(element), { card: "c1", side: "front" });
		const flip: HTMLButtonElement = shadow(element, ".flip")!;
		assert.equal(flip.getAttribute("aria-pressed"), "false");
		assert.isTrue(shadow(element, ".ratings")!.hidden, "the ratings appear after flipping");
		await click(element, ".flip");
		assert.deepEqual(visible(element), { card: "c1", side: "back" });
		assert.equal(flip.getAttribute("aria-pressed"), "true");
		assert.isFalse(shadow(element, ".ratings")!.hidden);
		assert.include(shadow(element, "[role=status]")!.textContent!, "A1", "the new side is announced");
	});

	it("flips with Space, moves with the arrow keys and rates with 1 to 4", async function () {
		const element: Any = await deck();
		const stage: HTMLElement = shadow(element, ".stage")!;
		assert.equal(stage.getAttribute("role"), "group");
		assert.equal(stage.getAttribute("aria-roledescription"), "Flashcard");
		assert.equal(stage.getAttribute("aria-label"), "Card 1 of 3, Front");
		await press(element, "Enter");
		assert.equal(visible(element).side, "back", "Enter on the card flips it");
		await press(element, " ");
		assert.equal(visible(element).side, "front");
		await press(element, " ");
		assert.equal(visible(element).side, "back");
		assert.equal(stage.getAttribute("aria-label"), "Card 1 of 3, Back");
		await press(element, "3");
		assert.deepEqual(visible(element), { card: "c2", side: "front" });
		await press(element, "1");
		assert.equal(visible(element).card, "c2", "a rating needs the answer first");
		await press(element, "ArrowRight");
		assert.equal(visible(element).card, "c3");
		await press(element, "ArrowLeft");
		await press(element, "ArrowLeft");
		assert.equal(visible(element).card, "c1");
		assert.include(shadow(element, ".progress")!.textContent!, "last rated Good");
	});

	it("flips when learners click the card, but not when they use a control in it", async function () {
		const markup: string = deckMarkup(2).replace("<p>Q1</p>", "<p>Q1 <a href=\"#x\">link</a></p><audio controls></audio>");
		const element: Any = await deck(markup);
		const card: Any = element.cards[0];
		card.querySelector("a").addEventListener("click", (event: Event) => event.preventDefault());
		card.querySelector("a").click();
		card.querySelector("audio").click();
		await settle(element);
		assert.equal(visible(element).side, "front");
		card.querySelector("p").click();
		await settle(element);
		assert.equal(visible(element).side, "back");
	});

	it("lets pointer input reach the card that is shown, not the cards stacked with it", async function () {
		const element: Any = await deck(deckMarkup(3));
		const text: HTMLElement = element.cards[0].querySelector("p");
		const box: DOMRect = text.getBoundingClientRect();
		const hit: Element | null = document.elementFromPoint(box.left + box.width / 2, box.top + box.height / 2);
		assert.strictEqual(hit, text, `hit ${hit?.localName}#${hit?.id}`);
	});

	it("keeps the hidden side out of the focus order and the accessibility tree", async function () {
		const markup: string = deckMarkup(2).replace("<p>A1</p>", "<p>A1 <a href=\"#x\">more</a></p>");
		const element: Any = await deck(markup);
		const card: Any = element.cards[0];
		const back: HTMLElement = shadow(card, ".side.back")!;
		assert.isTrue(back.inert);
		const link: HTMLAnchorElement = card.querySelector("a");
		link.focus();
		assert.notStrictEqual(document.activeElement, link, "a link on the hidden side cannot take the focus");
		await click(element, ".flip");
		assert.isFalse(back.inert);
		assert.isTrue(shadow(card, ".side.front")!.inert);
		link.focus();
		assert.strictEqual(document.activeElement, link);
	});

	it("publishes score and complete like the tasks package", async function () {
		const element: Any = await deck(deckMarkup(4));
		const declared: Any = (element.constructor as Any).signals;
		assert.equal(declared.score.shape, "number");
		assert.equal(declared.complete.shape, "boolean");
		const { score, complete } = element.signals;
		assert.isFunction(score.get);
		assert.notProperty(score, "set", "published signals are read-only");
		assert.strictEqual(score.get(), 0);
		assert.strictEqual(complete.get(), false);
		for (const rating of ["3", "4", "1", "2"]) {
			await press(element, " ");
			await press(element, rating);
		}
		assert.strictEqual(score.get(), 0.5);
		assert.strictEqual(complete.get(), true);
		assert.include(shadow(element, ".summary")!.textContent!, "Known: 2 of 4");
		await click(element, ".summary .primary");
		assert.equal(visible(element).card, "c3", "the review round starts with the first open card");
		assert.strictEqual(complete.get(), true, "a review keeps the ratings");
		await click(element, ".restart");
		assert.strictEqual(score.get(), 0, "start over forgets the ratings");
		assert.strictEqual(complete.get(), false);
	});

	it("studies both directions as authored without a direction picker", async function () {
		const element: Any = await deck(deckMarkup(2, `direction="both"`));
		assert.equal(shadow(element, ".stage")!.getAttribute("aria-label"), "Card 1 of 4, Front");
		const seen: string[] = [];
		for (let index = 0; index < 4; index++) {
			const { card, side } = visible(element);
			seen.push(`${card}:${side}`);
			await press(element, " ");
			await press(element, "4");
		}
		assert.deepEqual(seen, ["c1:front", "c2:front", "c1:back", "c2:back"]);
		assert.strictEqual(element.signals.complete.get(), true);
		assert.isNull(shadow(element, "select"));
		await click(element, ".restart");
		assert.deepEqual(visible(element), { card: "c1", side: "front" });
		assert.strictEqual(element.signals.complete.get(), false);
		assert.equal(element.getAttribute("direction"), "both");
	});

	it("aligns Shuffle and Start over with Flip card in a narrow deck", async function () {
		const element: Any = await deck(deckMarkup(3), { lang: "de" });
		const row = shadow(element, ".control-row")!;
		const shuffle = shadow(element, ".shuffle")!;
		const flip = shadow(element, ".flip")!;
		const restart = shadow(element, ".restart")!;
		const midY = (box: DOMRect) => box.top + box.height / 2;
		for (const width of [640, 300, 240]) {
			element.parentElement.style.inlineSize = `${width}px`;
			const [left, middle, right] = [shuffle, flip, restart].map(button => button.getBoundingClientRect());
			assert.closeTo(left.left, row.getBoundingClientRect().left, 1);
			assert.closeTo(right.right, row.getBoundingClientRect().right, 1);
			assert.closeTo(midY(left), midY(middle), 1);
			assert.closeTo(midY(right), midY(middle), 1);
			assert.isAtMost(left.right, middle.left);
			assert.isAtMost(middle.right, right.left);
		}
		await click(element, ".shuffle");
		assert.equal(shuffle.getAttribute("aria-pressed"), "true");
		assert.isFalse(element.hasAttribute("shuffle"));
	});

	it("brings cards back with spaced repetition until they are known", async function () {
		const element: Any = await deck(deckMarkup(2, "spaced-repetition"));
		assert.include(shadow(element, ".progress")!.textContent!, "Cards left: 2");
		assert.isNull(shadow(element, `[aria-label="Previous card"]`));
		await press(element, " ");
		await press(element, "1");
		assert.equal(visible(element).card, "c2");
		await press(element, " ");
		await press(element, "4");
		assert.equal(visible(element).card, "c1", "the card rated Again comes back");
		await press(element, " ");
		await press(element, "3");
		assert.equal(visible(element).card, "c1");
		assert.strictEqual(element.signals.complete.get(), false);
		await press(element, " ");
		await press(element, "3");
		assert.strictEqual(element.signals.complete.get(), true);
		assert.strictEqual(element.signals.score.get(), 1);
		assert.include(shadow(element, ".summary")!.textContent!, "Deck complete");
	});

	it("keeps the focus on a control when the rating buttons go away", async function () {
		const element: Any = await deck();
		shadow(element, ".flip")!.focus();
		await click(element, ".flip");
		const good: HTMLButtonElement = shadow(element, ".rate.good")!;
		good.focus();
		good.click();
		await settle(element);
		assert.strictEqual(element.shadowRoot.activeElement, shadow(element, ".flip"));
	});

	it("changes nothing in the authored HTML while learners study", async function () {
		const element: Any = await deck(deckMarkup(3, "shuffle", `<p>Title</p><webwriter-flashcard-hint><p>H</p></webwriter-flashcard-hint>`));
		const before: string = element.outerHTML;
		await press(element, " ");
		await press(element, "2");
		await click(element, ".shuffle");
		await click(element, ".flip");
		await press(element, "3");
		await settle(element);
		assert.equal(element.outerHTML, before);
	});

	it("opens a card hint as a popover and closes it when the face changes", async function () {
		const element: Any = await deck(deckMarkup(2).replace("<p>Q1</p>",
			"<p>Q1</p><webwriter-flashcard-hint><p>Card hint</p></webwriter-flashcard-hint>"));
		const hint: Any = element.querySelector("webwriter-flashcard-hint");
		const toggle: HTMLButtonElement = shadow(hint, ".toggle")!;
		const content: HTMLElement = shadow(hint, ".content")!;
		assert.equal(toggle.getAttribute("aria-expanded"), "false");
		assert.isFalse(content.matches(":popover-open"));
		assert.equal(toggle.getAttribute("aria-controls"), content.id);
		toggle.click();
		await settle(element);
		assert.equal(toggle.getAttribute("aria-expanded"), "true");
		assert.isTrue(content.matches(":popover-open"));
		hint.querySelector("p").click();
		await settle(element);
		assert.equal(visible(element).side, "front", "clicking the hint does not flip the card");
		await click(element, ".flip");
		assert.isFalse(content.matches(":popover-open"));
		assert.equal(toggle.getAttribute("aria-expanded"), "false");
		hint.classList.add("ww-beforeprint");
		assert.equal(getComputedStyle(content).display, "block");
		assert.equal(getComputedStyle(content).position, "static");
	});

	it("shows a legacy deck hint as ordinary text", async function () {
		const element: Any = await deck(deckMarkup(2, "", "<p>Title</p><webwriter-flashcard-hint><p>Legacy text</p></webwriter-flashcard-hint>"));
		const hint: Any = element.querySelector("webwriter-flashcard-hint");
		assert.strictEqual(shadow<HTMLSlotElement>(element, `slot[name="hint"]`)!.assignedElements()[0], hint);
		assert.isNull(shadow(hint, "button"));
		assert.isAbove(hint.querySelector("p").getBoundingClientRect().height, 0);
	});

	it("follows cards that are added or removed while learners study", async function () {
		const element: Any = await deck(deckMarkup(2));
		await press(element, " ");
		await press(element, "4");
		element.cards[0].remove();
		await until(() => element.signals.score.get() === 0, "the score follows the removed card");
		const card: HTMLElement = element.cards[0].cloneNode(true);
		card.id = "c9";
		element.append(card);
		await settle(element);
		assert.include(shadow(element, ".stage")!.getAttribute("aria-label")!, "of 2");
	});

	it("pauses audio on a side that is turned away", async function () {
		const markup: string = deckMarkup(2).replace("<p>Q1</p>", "<audio controls></audio>");
		const element: Any = await deck(markup);
		const audio: HTMLAudioElement = element.querySelector("audio");
		let paused: number = 0;
		Object.defineProperty(audio, "paused", { configurable: true, get: () => false });
		audio.pause = () => { paused++; };
		await click(element, ".flip");
		assert.isAbove(paused, 0);
	});

	it("speaks German in a German document", async function () {
		const element: Any = await deck(deckMarkup(2), { lang: "de-DE" });
		await until(() => shadow(element, ".flip")!.textContent!.includes("Karte umdrehen"), "the German catalog");
		assert.equal(shadow(element, ".stage")!.getAttribute("aria-roledescription"), "Lernkarte");
		assert.equal(shadowAll(element, ".rate").map(button => button.textContent!.trim().split(/\s/)[0]).join(), "Nochmal,Schwer,Gut,Leicht");
		const front: Any = element.querySelector("webwriter-flashcard-front");
		await until(() => shadow(front, ".label")!.textContent === "Vorderseite", "the face follows the language");
	});

	it("shows every card with both sides on paper", async function () {
		const element: Any = await deck(deckMarkup(3));
		for (const widget of [element, ...element.querySelectorAll("*")]) if (widget.localName.startsWith("webwriter-")) widget.classList.add("ww-beforeprint");
		await settle(element);
		for (const card of element.cards) {
			assert.notEqual(getComputedStyle(shadow(card, ".card")!).display, "none", card.id);
			assert.equal(getComputedStyle(shadow(card, ".side.back")!).visibility, "visible", card.id);
		}
		assert.equal(getComputedStyle(shadow(element, ".controls")!).display, "none");
		for (const widget of [element, ...element.querySelectorAll("*")]) widget.classList.remove("ww-beforeprint");
		for (const widget of [element, ...element.querySelectorAll("*")]) if (widget.getAttribute("class") === "") widget.removeAttribute("class");
	});
});

mocha.run();
