import { css, type CSSResult } from "lit";

export const deckStyles: CSSResult = css`
	:host {
		display: block;
		box-sizing: border-box;
		container-type: inline-size;
		min-inline-size: min(300px, 100%);
		max-inline-size: 2100px;
		color: var(--ww-text-color, inherit);
		font-family: var(--ww-font-family, inherit);

		--flashcards-edit-control-visibility: hidden;
		--flashcards-placeholder-override: "";
		--flashcards-muted: color-mix(in srgb, currentColor 72%, transparent);
		--flashcards-border: var(--ww-border-color, color-mix(in srgb, currentColor 30%, transparent));
		--flashcards-again: var(--ww-danger, #b3261e);
		--flashcards-hard: var(--ww-warning, #8a5a00);
		--flashcards-good: var(--ww-success, #1b7a3d);
		--flashcards-easy: var(--ww-focus-color, #0b5cad);
	}

	/* Reset the overrides so controls inherit their containing face's visibility. */
	:host(:is(:focus-within, :state(ww-element-selected), :state(ww-element-capture-selected), :state(flashcards-selection-within))) {
		--flashcards-edit-control-visibility: initial;
		--flashcards-placeholder-override: initial;
	}

	@media (any-hover: hover) {
		:host(:hover) {
			--flashcards-edit-control-visibility: initial;
			--flashcards-placeholder-override: initial;
		}
	}

	.deck {
		display: flex;
		flex-direction: column;
		gap: 0.75rem;
		padding: 0.75rem 1rem;
		border: 1px solid var(--flashcards-border);
		border-radius: 0.9rem;
		background: var(--ww-surface, Canvas);
	}

	/* Text the widget generates cannot be selected; the authored content in the slots can. */
	.deck {
		-webkit-user-select: none;
		user-select: none;
	}

	slot {
		-webkit-user-select: text;
		user-select: text;
	}

	.header {
		display: flex;
		flex-direction: column;
		gap: 0.35rem;
	}

	.header[hidden] {
		display: none;
	}

	slot[name="prompt"]::slotted(p) {
		margin: 0;
		font-weight: 600;
	}

	.stage {
		position: relative;
		display: grid;
		min-block-size: 9rem;
		border-radius: 0.75rem;
	}

	.stage:focus-visible {
		outline-offset: 4px;
	}

	/* All cards share one grid cell; only the current one takes pointer input (see the card's styles). */
	.stage ::slotted(webwriter-flashcard) {
		display: block;
		grid-area: 1 / 1;
		pointer-events: none;
	}

	.summary {
		grid-area: 1 / 1;
		display: flex;
		flex-direction: column;
		align-items: center;
		justify-content: center;
		gap: 0.4rem;
		padding: 1.25rem 1rem;
		border: 1px solid var(--flashcards-border);
		border-radius: 0.75rem;
		text-align: center;

		p {
			margin: 0;
		}
	}

	.summary-title {
		font-size: 1.2em;
		font-weight: 600;
	}

	.counts {
		display: flex;
		flex-wrap: wrap;
		justify-content: center;
		gap: 0.25rem 1rem;
		margin: 0;
		padding: 0;
		list-style: none;
		font-size: 0.9em;
		color: var(--flashcards-muted);
	}

	.controls {
		display: flex;
		flex-wrap: wrap;
		align-items: center;
		justify-content: center;
		gap: 0.5rem;
	}

	.control-row {
		display: grid;
		grid-template-columns: minmax(44px, 1fr) minmax(0, max-content) minmax(44px, 1fr);
		align-items: center;
		gap: 0.5rem;
		inline-size: 100%;
	}

	.control-row > button:not(.icon-button) {
		min-inline-size: 0;
		max-inline-size: 100%;
		text-align: center;
	}

	.control-row .flip {
		grid-column: 2;
	}

	.shuffle {
		grid-column: 1;
		justify-self: start;
	}

	:is(.add-card, .restart) {
		grid-column: 3;
		justify-self: end;
	}

	:is(.shuffle, .restart) {
		font-size: 0.875em;
	}

	.shuffle[aria-pressed="true"] {
		border-color: currentColor;
		background: color-mix(in srgb, currentColor 10%, var(--ww-surface, Canvas));
	}

	.flip,
	.primary {
		min-block-size: 2.75rem;
		padding-inline: 1.1em;
		border-width: 2px;
		font-weight: 600;
	}

	.flip {
		border-color: color-mix(in srgb, currentColor 75%, var(--ww-surface, Canvas));
	}

	.primary {
		border-color: var(--ww-theme-accent-2, #4a86c5);
	}

	.ratings {
		display: flex;
		flex-wrap: wrap;
		align-items: center;
		justify-content: center;
		gap: 0.4rem;
	}

	.ratings[hidden] {
		display: none;
	}

	.rate-label {
		flex-basis: 100%;
		text-align: center;
		font-size: 0.875em;
		color: var(--flashcards-muted);
	}

	.rate {
		min-inline-size: 6.5em;
		min-block-size: 2.75rem;
		border-width: 2px;
		border-color: var(--rating);
		background: color-mix(in srgb, var(--rating) 7%, var(--ww-surface, Canvas));
	}

	.rate:hover:not(:disabled) {
		background: color-mix(in srgb, var(--rating) 16%, var(--ww-surface, Canvas));
	}

	.again { --rating: var(--flashcards-again); }
	.hard { --rating: var(--flashcards-hard); }
	.good { --rating: var(--flashcards-good); }
	.easy { --rating: var(--flashcards-easy); }

	kbd {
		font: inherit;
		font-size: 0.75em;
		padding: 0 0.35em;
		border: 1px solid currentColor;
		border-radius: 0.25em;
		opacity: 0.7;
	}

	.navigation {
		display: grid;
		grid-template-columns: auto minmax(0, 1fr) auto;
		align-items: center;
		gap: 0.75rem;
	}

	.progress {
		display: flex;
		flex-direction: column;
		gap: 0.3rem;
		font-size: 0.875em;
		color: var(--flashcards-muted);
		text-align: center;
	}

	progress {
		inline-size: 100%;
		block-size: 0.5rem;
		accent-color: var(--flashcards-good);
	}

	.edit-actions {
		display: flex;
		flex-wrap: wrap;
		justify-content: flex-end;
		gap: 0.25rem;
		font-size: 0.875em;
	}

	@container (max-width: 30rem) {
		.deck {
			padding: 0.6rem;
		}

		.rate {
			flex: 1 1 calc(50% - 0.4rem);
			min-inline-size: 0;
		}

		.navigation {
			gap: 0.4rem;
		}

		.control-row > button {
			padding-inline: 0.45em;
		}

		.control-row :is(.shuffle > .icon, .restart > .icon, .flip kbd) {
			display: none;
		}
	}

	@container (max-width: 16rem) {
		.control-row :is(.shuffle, .restart) {
			inline-size: 44px;
		}

		.control-row :is(.shuffle, .restart) > span:not(.icon) {
			display: none;
		}

		.control-row :is(.shuffle, .restart) > .icon {
			display: inline-block;
		}
	}

	@media print {
		.deck {
			border: 0;
			padding: 0;
		}

		.stage {
			display: flex;
			flex-direction: column;
			gap: 0.5rem;
		}

		.controls,
		.navigation,
		.summary {
			display: none;
		}
	}

	:host(.ww-beforeprint) {
		.deck {
			border: 0;
			padding: 0;
		}

		.stage {
			display: flex;
			flex-direction: column;
			gap: 0.5rem;
		}

		.controls,
		.navigation,
		.summary {
			display: none;
		}
	}
`;
