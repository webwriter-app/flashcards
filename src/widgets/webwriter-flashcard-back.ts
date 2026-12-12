import { customElement } from "lit/decorators.js";
import { FlashcardFace } from "../components/flashcard-face";

declare global {
	interface HTMLElementTagNameMap {
		"webwriter-flashcard-back": WebwriterFlashcardBack;
	}
}

/**
 * The back side of a `<webwriter-flashcard>`, usually the answer or definition. Holds flow content: paragraphs with
 * formatting and MathML formulas, lists, `<picture>` with an `<img>`, `<figure>`, `<audio controls>` and more, and
 * optionally a `<webwriter-flashcard-hint>` as the last child.
 *
 * @slot - The content of the side.
 * @part face - The side's frame.
 * @part label - The generated label, "Back".
 */
@customElement("webwriter-flashcard-back")
export class WebwriterFlashcardBack extends FlashcardFace {
	protected readonly isFront: boolean = false;
}
