import { StudySession, shuffled, type Rating } from "../src/model/study-session";
import { assert, setup } from "./helpers";

setup();

/** A small seeded generator (mulberry32), so that shuffled orders repeat. */
function seeded(seed: number): () => number {
	let state: number = seed >>> 0;
	return () => {
		state = (state + 0x6d2b79f5) >>> 0;
		let value: number = state;
		value = Math.imul(value ^ (value >>> 15), value | 1);
		value ^= value + Math.imul(value ^ (value >>> 7), value | 61);
		return ((value ^ (value >>> 14)) >>> 0) / 4294967296;
	};
}

const keys: string[] = ["a", "b", "c", "d"];
const linear = (options: Partial<ConstructorParameters<typeof StudySession<string>>[1]> = {}): StudySession<string> =>
	new StudySession(keys, { direction: "front-to-back", shuffle: false, spaced: false, ...options });
const order = (session: StudySession<string>): string[] => {
	const seen: string[] = [];
	while (session.current && seen.length < 50) {
		seen.push(`${session.current.key}${session.current.reversed ? "'" : ""}`);
		session.flip();
		session.rate("good");
	}
	return seen;
};

describe("study session: directions and order", function () {
	it("studies every card once from the front", function () {
		const session: StudySession<string> = linear();
		assert.deepEqual(order(session), ["a", "b", "c", "d"]);
		assert.isTrue(session.finished);
		assert.isTrue(session.complete);
		assert.equal(session.score, 1);
	});

	it("studies every card once from the back", function () {
		assert.deepEqual(order(linear({ direction: "back-to-front" })), ["a'", "b'", "c'", "d'"]);
	});

	it("studies every card twice in both directions, the back-first items after the front-first ones", function () {
		const session: StudySession<string> = linear({ direction: "both", shuffle: true, random: seeded(3) });
		const seen: string[] = order(session);
		assert.lengthOf(seen, 8);
		assert.sameMembers(seen.slice(0, 4), ["a", "b", "c", "d"]);
		assert.sameMembers(seen.slice(4), ["a'", "b'", "c'", "d'"]);
		assert.equal(session.items.length, 8);
	});

	it("shows each card from a random side in mixed mode", function () {
		const session: StudySession<string> = linear({ direction: "mixed", random: seeded(1) });
		const seen: string[] = order(session);
		assert.lengthOf(seen, 4);
		assert.sameMembers(seen.map(item => item[0]), keys);
		assert.isTrue(seen.some(item => item.endsWith("'")) && seen.some(item => !item.endsWith("'")), seen.join());
	});

	it("shuffles with the given generator and keeps every card", function () {
		const a: string[] = order(linear({ shuffle: true, random: seeded(7) }));
		const b: string[] = order(linear({ shuffle: true, random: seeded(7) }));
		assert.deepEqual(a, b);
		assert.sameMembers(a, keys);
		assert.notDeepEqual(shuffled(Array.from({ length: 20 }, (_, index) => index), seeded(2)), Array.from({ length: 20 }, (_, index) => index));
	});
});

describe("study session: a pass through the deck", function () {
	it("flips, rates and moves on", function () {
		const session: StudySession<string> = linear();
		assert.isFalse(session.flipped);
		session.flip();
		assert.isTrue(session.flipped);
		session.rate("again");
		assert.isFalse(session.flipped);
		assert.equal(session.current?.key, "b");
		assert.equal(session.ratingOf(session.items[0]), "again");
	});

	it("moves back and forth without rating", function () {
		const session: StudySession<string> = linear();
		assert.isFalse(session.previous());
		assert.isTrue(session.next());
		assert.isTrue(session.next());
		assert.equal(session.current?.key, "c");
		assert.isTrue(session.previous());
		assert.equal(session.current?.key, "b");
	});

	it("counts the latest rating: Good and Easy are known", function () {
		const session: StudySession<string> = linear();
		const ratings: Rating[] = ["again", "hard", "good", "easy"];
		for (const rating of ratings) {
			session.flip();
			session.rate(rating);
		}
		assert.equal(session.known, 2);
		assert.equal(session.score, 0.5);
		assert.deepEqual(session.counts(), { again: 1, hard: 1, good: 1, easy: 1 });
		assert.isTrue(session.complete);
		session.previous();
		session.flip();
		session.rate("again");
		assert.equal(session.score, 0.25, "re-rating the last card replaces its rating");
	});

	it("is not complete while a card is unrated, even at the end", function () {
		const session: StudySession<string> = linear();
		session.next();
		for (let index = 0; index < 3; index++) {
			session.flip();
			session.rate("good");
		}
		assert.isTrue(session.finished);
		assert.isFalse(session.complete);
		assert.equal(session.score, 0.75);
	});

	it("reviews the cards that are not known yet and keeps the ratings", function () {
		const session: StudySession<string> = linear();
		for (const rating of ["good", "again", "easy", "hard"] as Rating[]) {
			session.flip();
			session.rate(rating);
		}
		assert.isTrue(session.review());
		assert.equal(session.roundLength, 2);
		assert.equal(session.current?.key, "b");
		assert.equal(session.score, 0.5);
		session.flip();
		session.rate("good");
		session.flip();
		session.rate("good");
		assert.equal(session.score, 1);
		assert.isFalse(session.review(), "nothing left to review");
	});
});

describe("study session: spaced repetition", function () {
	const spaced = (): StudySession<string> => linear({ spaced: true });

	it("brings a card rated Again back after two other cards", function () {
		const session: StudySession<string> = spaced();
		session.flip();
		session.rate("again");
		assert.deepEqual([session.current?.key], ["b"]);
		session.flip();
		session.rate("easy");
		session.flip();
		session.rate("easy");
		assert.equal(session.current?.key, "a");
	});

	it("takes a card out after Good twice in a row or Easy once", function () {
		const session: StudySession<string> = new StudySession(["a"], { direction: "front-to-back", shuffle: false, spaced: true });
		session.flip();
		session.rate("good");
		assert.equal(session.current?.key, "a", "a single card comes back at once");
		assert.isFalse(session.complete);
		assert.equal(session.score, 1, "Good counts as known");
		session.flip();
		session.rate("again");
		assert.equal(session.score, 0);
		session.flip();
		session.rate("good");
		session.flip();
		session.rate("hard");
		session.flip();
		session.rate("good");
		assert.isFalse(session.finished, "Hard breaks the streak");
		session.flip();
		session.rate("good");
		assert.isTrue(session.finished);
		assert.isTrue(session.complete);
		assert.equal(session.score, 1);
	});

	it("finishes when every card is known and skips without rating", function () {
		const session: StudySession<string> = spaced();
		assert.isTrue(session.next());
		assert.equal(session.current?.key, "b");
		assert.isFalse(session.previous());
		assert.isFalse(session.canGoBack);
		let steps: number = 0;
		while (!session.finished && steps++ < 100) {
			session.flip();
			session.rate(steps % 3 === 0 ? "again" : "good");
		}
		assert.isTrue(session.complete);
		assert.equal(session.score, 1);
		assert.isAbove(steps, 8);
	});
});

describe("study session: changes of the deck", function () {
	it("keeps the progress of the remaining cards and adds new cards to the round", function () {
		const session: StudySession<string> = linear();
		session.flip();
		session.rate("good");
		session.flip();
		session.rate("again");
		assert.equal(session.current?.key, "c");
		session.sync(["a", "c", "d", "e"]);
		assert.equal(session.current?.key, "c", "the current card stays");
		assert.equal(session.items.length, 4);
		assert.equal(session.known, 1);
		assert.equal(session.roundLength, 4);
		session.sync(["a", "d", "e"]);
		assert.equal(session.current?.key, "d", "the next card follows a removed current card");
		assert.deepEqual(order(session), ["d", "e"]);
		assert.isTrue(session.complete);
	});

	it("has nothing to do without cards", function () {
		const session: StudySession<string> = new StudySession([], { direction: "both", shuffle: true, spaced: false });
		assert.isTrue(session.finished);
		assert.isFalse(session.complete);
		assert.equal(session.score, 0);
	});
});

mocha.run();
