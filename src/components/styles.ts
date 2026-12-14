import { css, type CSSResult } from "lit";

/** Buttons and other controls the widgets render in their shadow DOM. They follow the document theme. */
export const controlStyles: CSSResult = css`
	button,
	select {
		box-sizing: border-box;
		font: inherit;
		color: inherit;
		border: 1px solid var(--ww-border-color, color-mix(in srgb, currentColor 45%, transparent));
		border-radius: 0.5rem;
		background: var(--ww-surface, Canvas);
		-webkit-user-select: none;
		user-select: none;
	}

	button {
		display: inline-flex;
		align-items: center;
		justify-content: center;
		gap: 0.4em;
		min-block-size: 2.25rem;
		padding: 0.3em 0.8em;
		cursor: pointer;
		line-height: 1.2;
	}

	select {
		min-block-size: 2.25rem;
		padding: 0.2em 0.5em;
	}

	button:hover:not(:disabled) {
		background: color-mix(in srgb, currentColor 8%, var(--ww-surface, Canvas));
	}

	button:disabled {
		opacity: 0.45;
		cursor: default;
	}

	:focus-visible {
		outline: 2px solid var(--ww-focus-color, #0b5cad);
		outline-offset: 2px;
	}

	.icon-button {
		min-inline-size: 2.25rem;
		padding: 0.3em;
	}

	.quiet {
		border-color: transparent;
		background: transparent;
	}

	.edit-only {
		visibility: var(--flashcards-edit-control-visibility, inherit);
	}

	@media (pointer: coarse) {
		button,
		select {
			min-block-size: 44px;
		}

		.icon-button {
			min-inline-size: 44px;
		}
	}

	.visually-hidden {
		position: absolute;
		inline-size: 1px;
		block-size: 1px;
		margin: -1px;
		padding: 0;
		overflow: hidden;
		clip-path: inset(50%);
		white-space: nowrap;
		border: 0;
	}

	@media print {
		button,
		select,
		.edit-only {
			display: none !important;
		}
	}

	:host(.ww-beforeprint) :is(button, select, .edit-only) {
		display: none !important;
	}
`;
