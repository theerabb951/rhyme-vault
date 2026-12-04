// Each template is used at most once per search, so no two sentences share a shape.
// Every noun line says "the" before the rhyme, which reads right for any noun.
const NOUN = [
	"Late night on the block, all I could think about was the {w}.",
	"She told me keep it quiet, then she whispered about the {w}.",
	"They laughed at my plans till I told them about the {w}.",
	"Rain on the window, I keep thinking back to the {w}.",
	"Grandpa used to sit me down and tell me stories of the {w}.",
	"The whole summer passed us by while we were talking about the {w}.",
	"Nobody warned me what would happen with the {w}.",
	"The first thing everybody noticed was the {w}.",
	"I wrote this whole verse just to tell you about the {w}.",
	"We stayed up until sunrise arguing over the {w}.",
	"Half the city still remembers the night of the {w}.",
	"Don't you ever lie to me again about the {w}.",
	"My little brother asked me what I knew about the {w}.",
	"The teacher stopped the class to ask us about the {w}.",
	"Every headline in the paper was about the {w}.",
	"We never found out the truth behind the {w}.",
	"Mama shook her head when I brought up the {w}.",
	"The whole crowd went quiet at the mention of the {w}.",
	"I flew across the country just to see the {w}.",
	"Some folks chase the money, I was chasing the {w}.",
	"Back in the day, the whole block was buzzing about the {w}.",
	"Pull up a chair and let me tell you about the {w}.",
	"Of all the things I lost that year, I miss the {w}.",
	"She smiled at me and changed the subject from the {w}.",
	"My phone kept ringing with questions about the {w}.",
	"It all started on the night we heard about the {w}.",
	"The radio would not stop playing songs about the {w}.",
	"Nobody in the room wanted to talk about the {w}.",
	"Years from now they will still be talking about the {w}.",
	"I turned the lights down low and thought about the {w}.",
	"The old man at the corner store still asks about the {w}.",
	"My best friend called me up at midnight about the {w}.",
	"I learned a lot of lessons from the {w}.",
	"Everybody had an opinion on the {w}.",
	"The last thing on my mind that night was the {w}.",
	"I kept a picture in my wallet of the {w}.",
	"We drove for hours just to get a look at the {w}.",
	"Write it in the history books, remember the {w}.",
	"The rumour going round the school was all about the {w}.",
	"I could not sleep a single wink because of the {w}.",
];
const VERB_BASE = [
	"When the pressure gets heavy, that's the moment that I {w}.",
	"Give me one more chance and watch how fast I {w}.",
	"They never thought a kid like me would learn to {w}.",
	"Turn the speakers up and let the whole room {w}.",
	"Some people talk about it, but I'd rather {w}.",
	"Even on my worst days I still find a way to {w}.",
	"Tell the doubters that I'm ready and it's time to {w}.",
	"My coach looked at me and said, it's your turn to {w}.",
	"I practiced every morning till I finally learned to {w}.",
	"Nobody ever told me that I'd have to {w}.",
	"When the music starts, you know I'm going to {w}.",
	"Some days it feels like all I ever do is {w}.",
	"If you're feeling brave tonight, then come with me and {w}.",
	"The hardest part of growing up was learning when to {w}.",
	"I made a promise to myself that I would never {w}.",
	"She looked at me and asked if I was ready to {w}.",
	"The only thing I've got left now is the will to {w}.",
	"Back when I was younger, I was way too scared to {w}.",
];
const VERB_ING = [
	"Phone on silent, all night long I kept on {w}.",
	"Look around this place, everybody here is {w}.",
	"Five years later and the rumours still keep {w}.",
	"The beat came on and suddenly the floor was {w}.",
	"All weekend long, the neighbours heard us {w}.",
	"Ever since that night, I can't stop {w}.",
	"The whole team spent the summer {w}.",
	"Grandma caught us in the kitchen {w}.",
	"There's no use in crying, so I just keep {w}.",
];
const VERB_ED = [
	"Back when I was broke, every dream I had was {w}.",
	"By the time the sun came up, the whole plan {w}.",
	"Nobody saw it coming when the story got {w}.",
	"One phone call and everything we built just {w}.",
	"By the end of the night, the whole thing had {w}.",
	"Everything I worked for felt like it had {w}.",
	"Somewhere down the line, the story got {w}.",
	"Before we even noticed, all of it had {w}.",
];
const ADJ = [
	"Walked in the room and the whole vibe turned {w}.",
	"I don't need the spotlight, I just want to stay {w}.",
	"Ten years on this grind and I'm still feeling {w}.",
	"Funny how the quiet ones are always so {w}.",
	"Cold coffee, old jacket, but my mind is {w}.",
	"They call my style different, I just call it {w}.",
	"Tonight the sky's so open everything feels {w}.",
	"My grandmother always told me never to act {w}.",
	"The city lights tonight are looking extra {w}.",
	"Some people never notice when you're feeling {w}.",
	"After all these years, the old house still looks {w}.",
	"The second that she walked in, the room got {w}.",
	"I'm not trying to brag, but lately I've been {w}.",
	"Nobody ever told me life would be this {w}.",
	"My heart was beating fast and my hands were {w}.",
	"Out here on the road, you have to keep it {w}.",
	"The whole town agreed the summer had been {w}.",
	"My teacher used to say that I was far too {w}.",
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
	"Those words kept ringing in my head all night: {w}.",
	"Mama wrote a note and left it on the fridge: {w}.",
	"If you ask me what it means to me, I'll tell you: {w}.",
	"Scribbled on the back of my notebook were the words {w}.",
	"The sign outside the old diner read {w}.",
	"Every time we meet, my uncle shouts out {w}.",
	"The title of my next album might be {w}.",
	"Someone spray-painted on the bridge the words {w}.",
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
