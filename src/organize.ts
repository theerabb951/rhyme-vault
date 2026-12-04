import { fill, makeDecks, slotFor } from "./sentences";

export type Word = { word: string; score: number; syllables: number; pos: string[]; freq: number };
export type Slang = { term: string; definition: string; example: string; thumbs: number };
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

export function organize(data: Payload): Results {
	const used = new Set<string>([key(data.word)]);
	const take = (w: string) => {
		const k = key(w);
		if (!k || used.has(k)) return false;
		used.add(k);
		return true;
	};

	const urban = data.urban.filter((u) => take(u.term));

	// Sentences get their own rhymes, spread across the list so they are not all the top few.
	const decks = makeDecks(data.word);
	const sentences: Sentence[] = [];
	const ranked = [...data.perfect].sort((a, b) => b.score - a.score);
	for (let i = 0; i < ranked.length && sentences.length < 12; i++) {
		if (i % 3 !== 1) continue;
		const w = ranked[i];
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

	const near = [...data.near].sort((a, b) => b.score - a.score).filter((w) => take(w.word)).slice(0, 160);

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
