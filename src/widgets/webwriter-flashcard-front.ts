import { customElement } from "lit/decorators.js";
import { FlashcardFace } from "../components/flashcard-face";

declare global {
	interface HTMLElementTagNameMap {
		"webwriter-flashcard-front": WebwriterFlashcardFront;
	}
}

/**
 * The front side of a `<webwriter-flashcard>`, usually the question or term. Holds flow content: paragraphs with
 * formatting and MathML formulas, lists, `<picture>` with an `<img>`, `<figure>`, `<audio controls>` and more, and
 * optionally a `<webwriter-flashcard-hint>` as the last child.
 *
 * @slot - The content of the side.
 * @part face - The side's frame.
 * @part label - The generated label, "Front".
 */
@customElement("webwriter-flashcard-front")
export class WebwriterFlashcardFront extends FlashcardFace {
	protected readonly isFront: boolean = true;
}
