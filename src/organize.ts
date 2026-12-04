import { fill, makeDecks, slotFor } from "./sentences";

export type Word = { word: string; score: number; syllables: number; pos: string[]; freq: number };
export type Slang = { term: string; definition: string; example: string };
export type Payload = { word: string; meaning: Slang | null; perfect: Word[]; near: Word[]; urban: Slang[] };
export type Sentence = { word: string; before: string; after: string };

export type Results = {
	meaning: Slang | null;
	urban: Slang[];
	sentences: Sentence[];
	perfect: { syllables: number; words: Word[] }[];
	phrases: Word[];
	near: Word[];
	total: number;
};

// "beat", "beats" and "Beat" all count as the same word, so only one of them is ever shown.
export function key(w: string): string {
	let k = w.toLowerCase().replace(/[^a-z ]/g, "").trim();
	if (k.length > 3 && k.endsWith("ies")) k = k.slice(0, -3) + "y";
	else if (k.length > 3 && k.endsWith("es") && /(ch|sh|x|ss)es$/.test(k)) k = k.slice(0, -2);
	else if (k.length > 3 && k.endsWith("s") && !k.endsWith("ss")) k = k.slice(0, -1);
	return k;
}

const SHORT_OK = new Set(["a", "i", "to", "of", "in", "on", "up", "my", "me", "it", "be", "go", "so", "no", "do", "at", "by", "an", "us", "we", "or", "is"]);
const BAD_END = new Set(["he", "she", "they", "we", "i", "the", "a", "an", "and", "of", "his", "her", "their", "our", "to", "is"]);

// The library has some broken word pairs ("ca ne", "grandson he"); keep phrases that read as real ones.
function goodPhrase(p: string): boolean {
	const parts = p.toLowerCase().split(" ").filter(Boolean);
	if (parts.length < 2) return true;
	if (parts.some((t) => t.length <= 2 && !SHORT_OK.has(t))) return false;
	return !BAD_END.has(parts[parts.length - 1]);
}

export function organize(data: Payload): Results {
	const used = new Set<string>([key(data.word)]);
	const take = (w: string) => {
		const k = key(w);
		if (!k || used.has(k)) return false;
		used.add(k);
		return true;
	};

	const urban = data.urban.filter((u) => take(u.term));

	// Sentences use everyday rhymes, each its own word, so the lines read naturally.
	const decks = makeDecks(data.word);
	const sentences: Sentence[] = [];
	const ranked = [...data.perfect].filter((w) => !w.word.includes(" ") || goodPhrase(w.word)).sort((a, b) => b.score - a.score);
	const everyday = (list: Word[]) =>
		list.filter((w) => !w.word.includes(" ") && w.freq >= 1.5).sort((a, b) => b.freq - a.freq);
	const common = [...everyday(data.perfect), ...everyday(data.near)];
	const multi = ranked.filter((w) => w.word.includes(" ")).slice(0, 3);
	for (const w of [...common, ...multi]) {
		if (sentences.length >= 12) break;
		const slot = slotFor(w.word, w.pos);
		if (!slot || !decks[slot].length) continue;
		if (!take(w.word)) continue;
		const tpl = decks[slot].shift() as string;
		sentences.push({ word: w.word, ...fill(tpl, w.word) });
	}

	const singles: Word[] = [];
	const phrases: Word[] = [];
	for (const w of ranked) {
		if (!take(w.word)) continue;
		(w.word.includes(" ") ? phrases : singles).push(w);
	}
	const groups = new Map<number, Word[]>();
	for (const w of singles) {
		const s = w.syllables || 1;
		groups.set(s, [...(groups.get(s) || []), w]);
	}
	const perfect = [...groups.entries()].sort((a, b) => a[0] - b[0]).map(([syllables, words]) => ({ syllables, words }));

	const near = [...data.near]
		.sort((a, b) => b.score - a.score)
		.filter((w) => goodPhrase(w.word) && take(w.word))
		.slice(0, 160);

	return {
		meaning: data.meaning,
		urban,
		sentences,
		perfect,
		phrases: phrases.slice(0, 80),
		near,
		total: used.size - 1,
	};
}
