<!-- webwriter:metadata:start -->
# Flashcards (`@webwriter/flashcards@1.0.0`)
[License: MIT](LICENSE) · Version 1.0.0 · `npm install @webwriter/flashcards`

Study a deck of flashcards: flip, rate yourself and repeat what you do not know yet.
<!-- webwriter:metadata:end -->

<!-- webwriter:manual:start -->
A deck of flashcards for vocabulary, key terms and other facts to learn by heart. Learners see one card at a time, turn it over, and rate how well they knew the answer: Again, Hard, Good or Easy. They can study the cards from the front, from the back, from a random side or in both directions, shuffle them, and review the cards they did not know yet. Buttons and helper texts follow the `lang` of the deck or document (English and German), so write only the cards in the learners' language.

## Markup

```html
<webwriter-flashcards direction="front-to-back">
	<p>Vocabulary: at the market</p>
	<webwriter-flashcard>
		<webwriter-flashcard-front>
			<p>the apple</p>
			<webwriter-flashcard-hint><p>It can be red or green.</p></webwriter-flashcard-hint>
		</webwriter-flashcard-front>
		<webwriter-flashcard-back><p>der Apfel</p></webwriter-flashcard-back>
	</webwriter-flashcard>
</webwriter-flashcards>
```

- Start the deck with an optional `<p>` for its title or instructions, then add one or more `<webwriter-flashcard>` children. The widget assigns roles from their tags and order. Older deck-level hints display as ordinary text.
- Each `<webwriter-flashcard>` holds exactly one `<webwriter-flashcard-front>` and then one `<webwriter-flashcard-back>`.
- A side holds flow content: paragraphs with formatting and links, MathML (`<math>`, with `display="block"` for a formula on its own line), lists, tables, `<picture><img src alt></picture>`, `<figure>`, `<audio controls src>` and `<video controls src>`. Give every image an `alt` and every formula an `alttext`: they are the card's text for screen readers. A side may end with one `<webwriter-flashcard-hint>`.
- A `<webwriter-flashcard-hint>` holds one or more `<p>`. The hint icon opens a speech bubble; on paper the text appears inline.
- `direction` is `front-to-back` (default), `back-to-front`, `mixed` (each card from a random side) or `both` (every card from the front, then every card from the back). `shuffle` and `spaced-repetition` are boolean attributes.

## Editing

Edit directly on the visible card, or click its frame to capture-select it in WebWriter. Use **Flip card** to edit the other side and the arrow buttons to browse the deck in document order. Select the deck or hover over it to reveal the authoring controls. Use the plus button above **Next card** to add a card and start editing its front. Use the inline controls to move or remove the current card. Add a hint to a card face, then open it with its **Hint** button to edit it.

## Studying

- Space or Enter on the card flips it; ← and → go to the previous and next card; 1 to 4 rate a flipped card. A click on the card flips it too, except on a link, a player or other control in it.
- **Shuffle** and **Start over** sit beside **Flip card**. The deck's author sets the study direction in the widget settings.
- Good and Easy count as known. Without `spaced-repetition` the deck is one pass through the cards, then learners may review the cards they did not know. With `spaced-repetition`, cards rated Again come back after two other cards, Hard after four and Good after eight; a card is done after Good twice in a row or Easy once.
- The deck publishes two signals for `<webwriter-pages>` conditions and other widgets: `score`, the share of cards (or card sides, for `both`) whose latest rating is Good or Easy, from 0 to 1, and `complete`, `true` once every card is rated (or, with spaced repetition, done).

## Limits

- Learner progress and shuffle choices stay on the page during the session and reset after a reload.
- The deck is not a graded task and does not join `<webwriter-quiz-results>`.
- A glossary written as a `<dl>` or a table must be converted into cards.

Icons from [Tabler Icons](https://tabler.io/icons), MIT License, Copyright (c) 2020-2026 Paweł Kuna.
<!-- webwriter:manual:end -->

<!-- webwriter:reference:start -->
## Usage
Each widget is a custom element with a script. From a CDN:

```html
<script type="module" src="https://cdn.jsdelivr.net/npm/@webwriter/flashcards/dist/widgets/webwriter-flashcards.js"></script>
<webwriter-flashcards></webwriter-flashcards>
```

With a bundler, run `npm install @webwriter/flashcards` and import `@webwriter/flashcards/widgets/webwriter-flashcards.js`.

## `WebwriterFlashcards` (`<webwriter-flashcards>`)

A deck of flashcards for self-study. Learners see one card at a time, flip it to see the other side, rate how well
they knew it (Again, Hard, Good, Easy) and see how many cards they know. They can study front to back, back to
front, from a random side or in both directions, and shuffle the deck. With `spaced-repetition`, cards come back
within the session until they are known. The learner's progress stays in memory: the authored HTML is the only
thing that is saved.

Children, in this order: an optional `<p>` as title or instructions, then one or more `<webwriter-flashcard>`.
A deck-level hint from an older deck is displayed as ordinary text. No `slot` attributes are needed.

Keys: Space (or Enter on the card) flips the card, the arrow keys move to the previous and next card, 1 to 4 rate it.

| Name (Attribute Name) | Type | Description | Default |
| :-- | :-- | :-- | :-- |
| `direction` | `Direction` | Which side learners see first: `front-to-back`, `back-to-front`, `mixed` (a random side per card) or `both` (every card twice, once from each side). | `"front-to-back"` |
| `shuffle` | `boolean` | Whether the cards start in a random order. Learners can change it for their session. | `false` |
| `spacedRepetition` (`spaced-repetition`) | `boolean` | Whether cards come back within the session until they are known (a Leitner queue), instead of one pass through the deck. | `false` |

**Signals:**
- `score` (number): Share of the cards that the learner knows, 0 to 1: the share whose latest rating is Good or Easy.
- `complete` (boolean): Whether the learner finished the deck: rated every card once, or with spaced repetition, learned every card.

**Properties:**
- `signals`: The published signals that `static signals` declares.
- `cards`: The `<webwriter-flashcard>` children in document order.

**Slots:**
- `prompt`: The first direct `<p>` child: a title or instructions.
- `hint`: Legacy deck-level hint content, displayed as ordinary text.
- `cards`: The `<webwriter-flashcard>` children.

**CSS parts:**
- `deck`: The frame around the deck.
- `stage`: The area that shows the current card, or the results at the end of a round.
- `summary`: The results at the end of a round, with a review button when cards remain open.
- `controls`: The study and card editing controls.
- `navigation`: The previous and next buttons with the progress.
- `options`: The learner's Shuffle and Start over buttons.

**CSS properties:**
- `--flashcards-again`: The color of the Again rating.
- `--flashcards-hard`: The color of the Hard rating.
- `--flashcards-good`: The color of the Good rating and the progress bar.
- `--flashcards-easy`: The color of the Easy rating.

**Methods:**
- `flip()`: Flips the current card.
- `next()`: Shows the next card. With spaced repetition, the current card goes to the end of the queue unrated.
- `previous()`: Shows the previous card. Not available with spaced repetition.
- `rate(rating)`: Rates the current card after it was flipped and moves on.
- `review()`: Starts a round with the cards that are not known yet.
- `restart()`: Starts the deck over: forgets the ratings of this session.
- `addCard()`: Adds an empty card after the last card (edit mode).

**Other methods:** `rateAgain()`, `rateHard()`, `rateGood()`, `rateEasy()`

**Editing config:** `label: Flashcards` · `description: A deck of cards with a front and a back that learners flip and rate.` · `content: p? webwriter-flashcard-hint? webwriter-flashcard+` · `isolating: true` · `resize: inline` · `uninsertable: true`

## `WebwriterFlashcard` (`<webwriter-flashcard>`)

One card of a `<webwriter-flashcards>` deck: a `<webwriter-flashcard-front>` and a `<webwriter-flashcard-back>`, in
this order. The deck shows one side at a time for both study and editing. Outside a deck, and on paper,
it shows both sides.

**Slots:**
- `front`: The `<webwriter-flashcard-front>` child.
- `back`: The `<webwriter-flashcard-back>` child.

**CSS parts:**
- `card`: The card.
- `side`: Each side of the card; also `front` or `back`.

**Editing config:** `label: Flashcard` · `content: webwriter-flashcard-front webwriter-flashcard-back` · `isolating: true` · `resize: none` · `uninsertable: true`

## `WebwriterFlashcardFront` (`<webwriter-flashcard-front>`)

The front side of a `<webwriter-flashcard>`, usually the question or term. Holds flow content: paragraphs with
formatting and MathML formulas, lists, `<picture>` with an `<img>`, `<figure>`, `<audio controls>` and more, and
optionally a `<webwriter-flashcard-hint>` as the last child.

**Slots:**
- default: The content of the side.

**CSS parts:**
- `face`: The side's frame.
- `label`: The generated label, "Front".

**Methods:**
- `addHint()`: Adds an empty hint at the end of this side (edit mode).

**Editing config:** `label: Front` · `content: flow+ webwriter-flashcard-hint?` · `isolating: true` · `movable: false` · `resize: none` · `uninsertable: true`

## `WebwriterFlashcardBack` (`<webwriter-flashcard-back>`)

The back side of a `<webwriter-flashcard>`, usually the answer or definition. Holds flow content: paragraphs with
formatting and MathML formulas, lists, `<picture>` with an `<img>`, `<figure>`, `<audio controls>` and more, and
optionally a `<webwriter-flashcard-hint>` as the last child.

**Slots:**
- default: The content of the side.

**CSS parts:**
- `face`: The side's frame.
- `label`: The generated label, "Back".

**Methods:**
- `addHint()`: Adds an empty hint at the end of this side (edit mode).

**Editing config:** `label: Back` · `content: flow+ webwriter-flashcard-hint?` · `isolating: true` · `movable: false` · `resize: none` · `uninsertable: true`

## `WebwriterFlashcardHint` (`<webwriter-flashcard-hint>`)

A hint is one or more `<p>` at the end of a `<webwriter-flashcard-front>` or `<webwriter-flashcard-back>`.
The Hint button opens a speech-bubble popover. The text is printed inline.

**Slots:**
- default: One or more `<p>`.

**CSS parts:**
- `toggle`: The button that opens and closes the hint.
- `content`: The hint text.

**Editing config:** `label: Hint` · `content: p+` · `isolating: true` · `movable: false` · `resize: none` · `uninsertable: true`

## Examples
Markup from the package's snippets: the most complete example of each widget variant, and one from each snippet. `…` marks a data URL shortened to its media type. Copy the structure and attribute encoding, then replace the content.

<details>
<summary>Vocabulary cards (example): <code>&lt;webwriter-flashcards&gt;</code></summary>

```html
<webwriter-flashcards direction="both" shuffle="">
	<p>Vocabulary: at the market</p>
	<webwriter-flashcard>
		<webwriter-flashcard-front><p lang="en">the apple</p></webwriter-flashcard-front>
		<webwriter-flashcard-back><p lang="de">der Apfel</p></webwriter-flashcard-back>
	</webwriter-flashcard>
	<webwriter-flashcard>
		<webwriter-flashcard-front><p lang="en">the pear</p></webwriter-flashcard-front>
		<webwriter-flashcard-back><p lang="de">die Birne</p></webwriter-flashcard-back>
	</webwriter-flashcard>
	<webwriter-flashcard>
		<webwriter-flashcard-front>
			<p lang="en">the cherry</p>
			<webwriter-flashcard-hint><p>It is small, round and red.</p></webwriter-flashcard-hint>
		</webwriter-flashcard-front>
		<webwriter-flashcard-back><p lang="de">die Kirsche</p></webwriter-flashcard-back>
	</webwriter-flashcard>
	<webwriter-flashcard>
		<webwriter-flashcard-front><p lang="en">the market</p></webwriter-flashcard-front>
		<webwriter-flashcard-back><p lang="de">der Markt</p></webwriter-flashcard-back>
	</webwriter-flashcard>
</webwriter-flashcards>
```

</details>

<details>
<summary>Key terms (example): <code>&lt;webwriter-flashcards&gt;</code></summary>

```html
<webwriter-flashcards spaced-repetition="">
	<p>Key terms: plants and cells</p>
	<webwriter-flashcard>
		<webwriter-flashcard-front><p><strong>Photosynthesis</strong></p></webwriter-flashcard-front>
		<webwriter-flashcard-back>
			<p>Plants use the energy of light to make glucose and oxygen from carbon dioxide and water.</p>
			<math display="block" alttext="6 CO2 plus 6 H2O gives C6H12O6 plus 6 O2"><mrow><mn>6</mn><msub><mi mathvariant="normal">CO</mi><mn>2</mn></msub><mo>+</mo><mn>6</mn><msub><mi mathvariant="normal">H</mi><mn>2</mn></msub><mi mathvariant="normal">O</mi><mo>→</mo><msub><mi mathvariant="normal">C</mi><mn>6</mn></msub><msub><mi mathvariant="normal">H</mi><mn>12</mn></msub><msub><mi mathvariant="normal">O</mi><mn>6</mn></msub><mo>+</mo><mn>6</mn><msub><mi mathvariant="normal">O</mi><mn>2</mn></msub></mrow></math>
		</webwriter-flashcard-back>
	</webwriter-flashcard>
	<webwriter-flashcard>
		<webwriter-flashcard-front>
			<picture><img src="data:image/svg+xml,…" alt="A cell with a round structure inside; an arrow points at it." width="160" height="100"></picture>
			<p>What is the marked part of the cell called?</p>
		</webwriter-flashcard-front>
		<webwriter-flashcard-back><p>The <strong>nucleus</strong>. It holds the cell’s DNA.</p></webwriter-flashcard-back>
	</webwriter-flashcard>
	<webwriter-flashcard>
		<webwriter-flashcard-front>
			<p>Mitochondrion</p>
			<webwriter-flashcard-hint><p>Think of a power station.</p></webwriter-flashcard-hint>
		</webwriter-flashcard-front>
		<webwriter-flashcard-back><p>The part of the cell that releases energy from glucose (cellular respiration).</p></webwriter-flashcard-back>
	</webwriter-flashcard>
	<webwriter-flashcard>
		<webwriter-flashcard-front><p>Area of a circle with radius <math><mi>r</mi></math></p></webwriter-flashcard-front>
		<webwriter-flashcard-back><math display="block" alttext="A equals pi r squared"><mrow><mi>A</mi><mo>=</mo><mi>π</mi><msup><mi>r</mi><mn>2</mn></msup></mrow></math></webwriter-flashcard-back>
	</webwriter-flashcard>
</webwriter-flashcards>
```

</details>

## Snippets
Examples and templates that WebWriter inserts as they are: Flashcards (`@webwriter/flashcards/snippets/flashcards.html`), Vocabulary cards (example) (`@webwriter/flashcards/snippets/vocabulary.html`), Key terms (example) (`@webwriter/flashcards/snippets/key-terms.html`).

*Attributes configure a widget in HTML; properties, methods and events are its JavaScript API. Signals are values a widget publishes; a widget with an id publishes them as `#id[signal]`, which another widget's effect attribute reads. Editing config describes how [WebWriter](https://webwriter.app) treats the widget.*
<!-- webwriter:reference:end -->

---
*Generated with @webwriter/build@1.16.0*
