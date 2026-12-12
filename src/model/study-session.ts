/** How well a learner knew a card, rated after seeing its answer. */
export type Rating = "again" | "hard" | "good" | "easy";

/** The ratings in the order of the buttons. */
export const RATINGS: readonly Rating[] = ["again", "hard", "good", "easy"];

/**
 * Which side a learner sees first: `front-to-back` and `back-to-front` show every card once from that side, `mixed`
 * shows every card once from a random side, and `both` shows every card twice, once from each side.
 */
export type Direction = "front-to-back" | "back-to-front" | "mixed" | "both";

export const DIRECTIONS: readonly Direction[] = ["front-to-back", "back-to-front", "mixed", "both"];

/** One card as it is studied: `reversed` items show the back first. */
export type StudyItem<K> = { readonly key: K; readonly reversed: boolean };

export type SessionOptions = {
	direction: Direction;
	/** Studies the items in a random order. */
	shuffle: boolean;
	/** Brings cards back until they are known (a Leitner queue within the session) instead of one pass through the deck. */
	spaced: boolean;
	/** Random numbers in [0, 1); tests pass a seeded generator. */
	random?: () => number;
};

/** A card counts as known while its latest rating is `good` or `easy`. */
export const isKnown = (rating: Rating | undefined): boolean => rating === "good" || rating === "easy";

/** In a spaced session, a rated card comes back after this many other cards. */
const GAPS: Readonly<Record<"again" | "hard" | "good", number>> = { again: 2, hard: 4, good: 8 };

/** In a spaced session, a card leaves the queue after this many `good` ratings in a row, or at once with `easy`. */
const RETIRE_AFTER: number = 2;

export function shuffled<T>(items: readonly T[], random: () => number): T[] {
	const result: T[] = [...items];
	for (let index = result.length - 1; index > 0; index--) {
		const other: number = Math.floor(random() * (index + 1));
		[result[index], result[other]] = [result[other], result[index]];
	}
	return result;
}

/**
 * One study session over a deck. It holds the learner's progress in memory only; the deck's authored HTML is not
 * touched. Without `spaced`, a round is one pass through the items, and learners move back and forth freely. With
 * `spaced`, the current card is always the first of a queue: a rating puts it back a few cards later, or takes it
 * out when it is known (two `good` ratings in a row, or one `easy`).
 */
export class StudySession<K> {
	readonly options: Readonly<SessionOptions>;
	#random: () => number;
	#items: StudyItem<K>[] = [];
	#order: StudyItem<K>[] = [];
	#position: number = 0;
	#flipped: boolean = false;
	#ratings: Map<StudyItem<K>, Rating> = new Map();
	#streaks: Map<StudyItem<K>, number> = new Map();

	constructor(keys: readonly K[], options: SessionOptions) {
		this.options = { ...options };
		this.#random = options.random ?? Math.random;
		this.#items = this.#itemsFor(keys);
		this.#order = this.#arrange(this.#items);
	}

	#itemsFor(keys: readonly K[]): StudyItem<K>[] {
		switch (this.options.direction) {
			case "back-to-front":
				return keys.map(key => ({ key, reversed: true }));
			case "mixed":
				return keys.map(key => ({ key, reversed: this.#random() < 0.5 }));
			case "both":
				return [...keys.map(key => ({ key, reversed: false })), ...keys.map(key => ({ key, reversed: true }))];
			default:
				return keys.map(key => ({ key, reversed: false }));
		}
	}

	/** The order of a round. Both sides of a card stay apart: all front-first items come before the back-first ones. */
	#arrange(items: readonly StudyItem<K>[]): StudyItem<K>[] {
		if (!this.options.shuffle) return [...items];
		const forward: StudyItem<K>[] = items.filter(item => !item.reversed);
		const reverse: StudyItem<K>[] = items.filter(item => item.reversed);
		if (this.options.direction !== "both") return shuffled(items, this.#random);
		return [...shuffled(forward, this.#random), ...shuffled(reverse, this.#random)];
	}

	/** Every item of the session. */
	get items(): readonly StudyItem<K>[] {
		return this.#items;
	}

	/** The item on screen, or undefined when the round is over. */
	get current(): StudyItem<K> | undefined {
		return this.#order[this.#position];
	}

	/** Whether the current item shows its answer. */
	get flipped(): boolean {
		return this.#flipped;
	}

	/** The index of the current item in the round: 0 in a spaced session, where the current item is always first. */
	get position(): number {
		return this.#position;
	}

	/** The items of the round: all of a pass, or the queue of a spaced session. */
	get roundLength(): number {
		return this.#order.length;
	}

	/** The round is over: the pass reached its end, or the spaced queue is empty. */
	get finished(): boolean {
		return this.#position >= this.#order.length;
	}

	/** Every item has been rated (a pass), or every item has left the queue (spaced). */
	get complete(): boolean {
		if (!this.#items.length) return false;
		return this.options.spaced ? this.#order.length === 0 : this.#items.every(item => this.#ratings.has(item));
	}

	/** The number of items whose latest rating is `good` or `easy`. */
	get known(): number {
		return this.#items.filter(item => isKnown(this.#ratings.get(item))).length;
	}

	/** The share of items known, 0 to 1. */
	get score(): number {
		return this.#items.length ? this.known / this.#items.length : 0;
	}

	/** The items that are not known yet: rated `again` or `hard`, or not rated. */
	get unknown(): number {
		return this.#items.length - this.known;
	}

	get canGoBack(): boolean {
		return !this.options.spaced && this.#position > 0;
	}

	ratingOf(item: StudyItem<K> | undefined): Rating | undefined {
		return item ? this.#ratings.get(item) : undefined;
	}

	/** How many items have each latest rating. */
	counts(): Record<Rating, number> {
		const counts: Record<Rating, number> = { again: 0, hard: 0, good: 0, easy: 0 };
		for (const rating of this.#ratings.values()) counts[rating]++;
		return counts;
	}

	flip(): void {
		if (this.current) this.#flipped = !this.#flipped;
	}

	/** Records the rating of the current item and moves on. */
	rate(rating: Rating): void {
		const item: StudyItem<K> | undefined = this.current;
		if (!item) return;
		this.#ratings.set(item, rating);
		this.#flipped = false;
		if (!this.options.spaced) {
			this.#position++;
			return;
		}
		const streak: number = rating === "good" ? (this.#streaks.get(item) ?? 0) + 1 : 0;
		this.#streaks.set(item, streak);
		this.#order.shift();
		if (rating === "easy" || (rating === "good" && streak >= RETIRE_AFTER)) return;
		this.#order.splice(Math.min(GAPS[rating as keyof typeof GAPS], this.#order.length), 0, item);
	}

	/** The next item. In a spaced session, the current item goes to the end of the queue unrated. */
	next(): boolean {
		if (this.finished) return false;
		this.#flipped = false;
		if (this.options.spaced) {
			if (this.#order.length < 2) return false;
			this.#order.push(this.#order.shift()!);
		} else this.#position++;
		return true;
	}

	previous(): boolean {
		if (!this.canGoBack) return false;
		this.#flipped = false;
		this.#position--;
		return true;
	}

	/** Starts a round with the items that are not known yet, keeping the ratings. False if every item is known. */
	review(): boolean {
		const open: StudyItem<K>[] = this.#items.filter(item => !isKnown(this.#ratings.get(item)));
		if (!open.length) return false;
		for (const item of open) this.#streaks.delete(item);
		this.#order = this.#arrange(open);
		this.#position = 0;
		this.#flipped = false;
		return true;
	}

	/**
	 * Follows a change of the deck: items of removed cards leave the session, cards that were added join the end of the
	 * round unrated, and the progress on the other cards stays.
	 */
	sync(keys: readonly K[]): void {
		const kept: Set<K> = new Set(keys);
		const known: Set<K> = new Set(this.#items.map(item => item.key));
		const current: StudyItem<K> | undefined = this.current;
		const added: StudyItem<K>[] = this.#itemsFor(keys.filter(key => !known.has(key)));
		const order: Map<K, number> = new Map(keys.map((key, index) => [key, index]));
		this.#items = [...this.#items.filter(item => kept.has(item.key)), ...added]
			.sort((a, b) => Number(a.reversed) - Number(b.reversed) || order.get(a.key)! - order.get(b.key)!);
		for (const item of [...this.#ratings.keys()]) if (!kept.has(item.key)) this.#ratings.delete(item);
		for (const item of [...this.#streaks.keys()]) if (!kept.has(item.key)) this.#streaks.delete(item);
		const before: number = this.#order.slice(0, this.#position).filter(item => kept.has(item.key)).length;
		this.#order = [...this.#order.filter(item => kept.has(item.key)), ...this.#arrange(added)];
		this.#position = Math.min(before, this.#order.length);
		if (this.current !== current) this.#flipped = false;
	}
}
