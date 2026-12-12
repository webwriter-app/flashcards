import type { MsgFn } from "@lit/localize";
import { LitElementWw } from "@webwriter/lit";
import { localizer, type Localizer } from "@webwriter/lit/localize";
import { templates as de } from "../../localization/generated/de";
import { sourceLocale, targetLocales } from "../../localization/generated/locale-codes";

const catalogs: Record<string, typeof de> = { de };

/**
 * The base of the package's elements: each follows the language of its `lang` or of its ancestors, in English or
 * German. The catalogs are part of the bundle, so a language change loads nothing.
 */
export class FlashcardsElement extends LitElementWw {
	localize: Localizer = localizer(this, {
		sourceLocale,
		targetLocales,
		load: async (locale: string) => ({ templates: catalogs[locale] ?? {} }),
		drawer: true,
	});

	/**
	 * `msg()` of `@lit/localize` in this widget's language.
	 * @internal
	 */
	get msg(): MsgFn {
		return this.localize.msg;
	}

	/** Puts the caret at the start of authored content that a control just added, once the editor has handled the click. */
	protected placeCaret(node: Node): void {
		setTimeout(() => {
			if (!node.isConnected || !this.contains(node)) return;
			const active: Element | null | undefined = this.shadowRoot?.activeElement;
			if (active instanceof HTMLElement) active.blur();
			this.ownerDocument.getSelection()?.collapse(node, 0);
		});
	}
}
