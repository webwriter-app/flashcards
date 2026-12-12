const MAX_LENGTH: number = 300;

/**
 * A plain-text reading of authored face content for an announcement: the text, the `alt` of images, the `alttext`
 * (or text) of formulas and a word for audio and video. Hints are left out, since learners open them on request.
 */
export function spokenText(root: Element, mediaLabel: string): string {
	const parts: string[] = [];
	const visit = (node: Node): void => {
		if (node.nodeType === Node.TEXT_NODE) {
			parts.push(node.textContent ?? "");
			return;
		}
		if (!(node instanceof Element)) return;
		switch (node.localName) {
			case "webwriter-flashcard-hint":
			case "script":
			case "style":
			case "template":
				return;
			case "img":
				parts.push(` ${node.getAttribute("alt") ?? ""} `);
				return;
			case "audio":
			case "video":
				parts.push(` ${mediaLabel} `);
				return;
			case "math":
				parts.push(` ${node.getAttribute("alttext") ?? node.textContent ?? ""} `);
				return;
		}
		const block: boolean = !["a", "abbr", "b", "bdi", "bdo", "cite", "code", "data", "del", "dfn", "em", "i", "ins", "kbd", "mark", "q", "s", "samp", "small", "span", "strong", "sub", "sup", "time", "u", "var"].includes(node.localName);
		if (block) parts.push(" ");
		node.childNodes.forEach(visit);
		if (block) parts.push(" ");
	};
	root.childNodes.forEach(visit);
	const text: string = parts.join("").replace(/\s+/g, " ").trim();
	return text.length > MAX_LENGTH ? `${text.slice(0, MAX_LENGTH - 1).trimEnd()}…` : text;
}
