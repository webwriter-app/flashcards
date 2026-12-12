import ArrowDownIcon from "@tabler/icons/outline/arrow-down.svg";
import ArrowUpIcon from "@tabler/icons/outline/arrow-up.svg";
import BulbIcon from "@tabler/icons/outline/bulb.svg";
import ChevronLeftIcon from "@tabler/icons/outline/chevron-left.svg";
import ChevronRightIcon from "@tabler/icons/outline/chevron-right.svg";
import PlusIcon from "@tabler/icons/outline/plus.svg";
import RefreshIcon from "@tabler/icons/outline/refresh.svg";
import RepeatIcon from "@tabler/icons/outline/repeat.svg";
import RotateIcon from "@tabler/icons/outline/rotate-clockwise-2.svg";
import ShuffleIcon from "@tabler/icons/outline/arrows-shuffle.svg";
import TrashIcon from "@tabler/icons/outline/trash.svg";
import { css, html, type CSSResult, type TemplateResult } from "lit";
import { styleMap } from "lit/directives/style-map.js";

/** Tabler icons (MIT), bundled as data URLs. */
export const icons = {
	add: PlusIcon,
	down: ArrowDownIcon,
	flip: RotateIcon,
	hint: BulbIcon,
	next: ChevronRightIcon,
	previous: ChevronLeftIcon,
	remove: TrashIcon,
	restart: RefreshIcon,
	review: RepeatIcon,
	shuffle: ShuffleIcon,
	up: ArrowUpIcon,
} as const;

/** The icons as CSS images. The bundler leaves quotes in the SVG data URLs, which would end a CSS string. */
const images: Record<keyof typeof icons, string> = Object.fromEntries(Object.entries(icons).map(([name, url]) =>
	[name, `url("${url.replace(/["#]/g, (char: string) => encodeURIComponent(char))}")`])) as Record<keyof typeof icons, string>;

/** An icon in the text color; screen readers skip it. */
export function icon(name: keyof typeof icons): TemplateResult {
	return html`<span class="icon" aria-hidden="true" style=${styleMap({ "--icon": images[name] })}></span>`;
}

export const iconStyles: CSSResult = css`
	.icon {
		display: inline-block;
		flex: none;
		inline-size: 1.15em;
		block-size: 1.15em;
		background-color: currentColor;
		mask: var(--icon) center / contain no-repeat;
		-webkit-mask: var(--icon) center / contain no-repeat;
	}
`;
