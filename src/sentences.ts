// Each template is used at most once per search, so no two sentences share a shape.
const NOUN = [
	"I came up from nothing, now I'm sitting on {a}.",
	"Late night on the block, all I could see was the {w}.",
	"She told me keep it quiet, then she handed me the {w}.",
	"Every verse I ever wrote was built around {a}.",
	"Mama said be patient, good things find you like {a}.",
	"They laughed at my plans till I pulled up with the {w}.",
	"Rain on the window, thinking back about that {w}.",
	"No map, no signal, just my gut and {a}.",
	"We split the last dollar and we bought ourselves {a}.",
	"The crowd went silent when the beat dropped like {a}.",
	"Grandpa kept a secret folded up inside {a}.",
	"Running through the city with my heart inside {a}.",
	"Whole summer passed us by while we were chasing that {w}.",
	"Lights off in the studio, the only glow's the {w}.",
];
const VERB_BASE = [
	"When the pressure gets heavy, that's the moment that I {w}.",
	"Give me one more chance and watch how fast I {w}.",
	"They never thought a kid like me would learn to {w}.",
	"Turn the speakers up and let the whole room {w}.",
	"Some people talk about it, but I'd rather {w}.",
	"Even on my worst days I still find a way to {w}.",
	"Tell the doubters that I'm ready and it's time to {w}.",
];
const VERB_ING = [
	"Phone on silent, all night long I kept on {w}.",
	"Look around this place, everybody here is {w}.",
	"Five years later and the rumours still keep {w}.",
	"The beat came on and suddenly the floor was {w}.",
];
const VERB_ED = [
	"Back when I was broke, every dream I had was {w}.",
	"By the time the sun came up, the whole plan {w}.",
	"Nobody saw it coming when the story got {w}.",
	"One phone call and everything we built just {w}.",
];
const ADJ = [
	"Walked in the room and the whole vibe turned {w}.",
	"I don't need the spotlight, I just want to stay {w}.",
	"Ten years on this grind and I'm still feeling {w}.",
	"Funny how the quiet ones are always so {w}.",
	"Cold coffee, old jacket, but my mind is {w}.",
	"They call my style different, I just call it {w}.",
	"Tonight the sky's so open everything feels {w}.",
];
const ADV = [
	"She looked me in the eye and said it {w}.",
	"Moving through the noise, I keep it {w}.",
	"Every single bar I wrote, I wrote it {w}.",
];
const PHRASE = [
	"Said I'd never make it, now they call me {w}.",
	"Thinking back on all of it, the answer was {w}.",
	"Hook goes hard and the chorus says {w}.",
];

export type Slot = "noun" | "base" | "ing" | "ed" | "adj" | "adv" | "phrase";

const SMALL_WORDS = new Set(
	"so no go though although ago also too below above unto into onto upon o oh yo ho lo whoa so-so whom who you they them their there then than very really yet both either neither each every much more most such quite rather already almost always ever never maybe".split(
		" ",
	),
);

export function slotFor(word: string, pos: string[]): Slot | null {
	if (word.includes(" ")) return "phrase";
	const w = word.toLowerCase();
	if (w.length < 3 || SMALL_WORDS.has(w) || !pos.length) return null;
	// Only the word's most likely use, so "ratio" is never treated as a verb.
	const main = pos[0];
	if (main === "v") {
		if (w.endsWith("ing")) return "ing";
		if (w.endsWith("ed")) return "ed";
		if (w.endsWith("s")) return null;
		return "base";
	}
	if (main === "adj") return "adj";
	if (main === "n") return "noun";
	if (main === "adv" && w.endsWith("ly")) return "adv";
	return null;
}

function seeded(seed: string) {
	let h = 2166136261;
	for (const c of seed) h = Math.imul(h ^ c.charCodeAt(0), 16777619);
	return () => {
		h = Math.imul(h ^ (h >>> 15), 2246822507);
		h = Math.imul(h ^ (h >>> 13), 3266489909);
		return ((h ^= h >>> 16) >>> 0) / 4294967296;
	};
}

function shuffle<T>(list: T[], rand: () => number): T[] {
	const out = [...list];
	for (let i = out.length - 1; i > 0; i--) {
		const j = Math.floor(rand() * (i + 1));
		[out[i], out[j]] = [out[j], out[i]];
	}
	return out;
}

export function makeDecks(seed: string): Record<Slot, string[]> {
	const r = seeded(seed);
	return {
		noun: shuffle(NOUN, r),
		base: shuffle(VERB_BASE, r),
		ing: shuffle(VERB_ING, r),
		ed: shuffle(VERB_ED, r),
		adj: shuffle(ADJ, r),
		adv: shuffle(ADV, r),
		phrase: shuffle(PHRASE, r),
	};
}

export function fill(template: string, word: string): { before: string; after: string } {
	const article = /^[aeiou]/i.test(word) ? "an" : "a";
	const t = template.replace("{a}", `${article} {w}`);
	const [before, after] = t.split("{w}");
	return { before, after };
}
