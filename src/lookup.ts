import type { Payload, Slang, Word } from "./organize";

type DmWord = { word: string; score?: number; numSyllables?: number; tags?: string[]; defs?: string[] };

function clean(text: string, max: number): string {
	const t = (text || "").replace(/\[|\]/g, "").replace(/\r/g, "").replace(/\n{2,}/g, "\n").trim();
	return t.length > max ? t.slice(0, max).replace(/\s+\S*$/, "") + "…" : t;
}

async function datamuse(query: string): Promise<DmWord[]> {
	for (let attempt = 0; attempt < 3; attempt++) {
		try {
			const res = await fetch(`https://api.datamuse.com/words?${query}`);
			if (res.ok) return (await res.json()) as DmWord[];
		} catch {
			// The library sometimes refuses a burst of requests; wait and try again.
		}
		await new Promise((r) => setTimeout(r, 700 * (attempt + 1)));
	}
	throw new Error("The rhyme library did not answer. Try again in a moment.");
}

const cache = new Map<string, Payload>();

async function urban(term: string): Promise<Slang | null> {
	try {
		const res = await fetch(`https://api.urbandictionary.com/v0/define?term=${encodeURIComponent(term)}`);
		if (!res.ok) return null;
		const data = (await res.json()) as {
			list?: { word: string; definition: string; example: string; thumbs_up: number; thumbs_down: number }[];
		};
		const list = (data.list || []).filter((d) => d.word.toLowerCase().trim() === term.toLowerCase().trim());
		if (!list.length) return null;
		// The first entry is the dictionary's own top pick.
		const top = list.find((d) => d.definition && d.definition.length > 12);
		if (!top) return null;
		return { term: top.word, definition: clean(top.definition, 260), example: clean(top.example, 200) };
	} catch {
		return null;
	}
}

// Dictionary entries that mark a word as a name, an old spelling or a foreign term rather than everyday English.
const NOT_ENGLISH =
	/surname|given name|male name|female name|archaic|obsolete|spelling of|form of|abbreviation|initialism|acronym|band\b|romanization|transliteration|vowel|letter of|city in|town in|village in|river in|province|language|currency|\((spanish|french|italian|portuguese|latin|german|japanese|chinese|hawaiian|hindi)/i;

const SHORT_WORDS = new Set(["a", "i", "o", "oh", "ah", "aw", "go", "so", "no", "yo", "lo", "do", "to", "we", "me", "he", "be", "my", "by", "hi", "up", "us", "ax", "ox", "ya", "ma", "pa"]);

function englishWord(w: DmWord): boolean {
	const defs = w.defs || [];
	const freq = Number((w.tags || []).find((t) => t.startsWith("f:"))?.slice(2) ?? 0);
	if (freq < 0.01) return false;
	if (w.word.length <= 2 && !SHORT_WORDS.has(w.word.toLowerCase())) return false;
	// Datamuse marks proper nouns with a capital "N" before the definition.
	return defs.some((d) => !d.startsWith("N\t") && !NOT_ENGLISH.test(d));
}

function slim(list: DmWord[]): Word[] {
	return list
		// Only words with an English dictionary entry, and no names of people or places:
		// this drops the Spanish and other foreign words the library picks up.
		.filter((w) => /^[a-z' -]+$/i.test(w.word) && englishWord(w) && !(w.tags || []).includes("prop"))
		.map((w) => ({
			word: w.word,
			score: w.score ?? 0,
			syllables: w.numSyllables ?? 0,
			// Place names and other proper nouns never go into a sentence slot.
			pos: (w.tags || []).includes("prop") ? [] : (w.tags || []).filter((t) => ["n", "v", "adj", "adv"].includes(t)),
			freq: Number((w.tags || []).find((t) => t.startsWith("f:"))?.slice(2) ?? 0),
		}));
}

export async function lookup(raw: string): Promise<Payload> {
	const word = raw.trim().toLowerCase().slice(0, 60);
	const hit = cache.get(word);
	if (hit) return hit;
	const q = encodeURIComponent(word);
	const perfect = await datamuse(`rel_rhy=${q}&max=1000&md=psfd`);
	const near = await datamuse(`rel_nry=${q}&max=1000&md=psfd`);
	const p = slim(perfect);
	const n = slim(near);

	// Slang tends to hide in the rarer words, so check a mix of the closest and the rarest rhymes.
	const pool = [...p, ...n];
	const seen = new Set<string>();
	const picks: string[] = [];
	const byRare = [...pool].sort((a, b) => a.freq - b.freq);
	const byScore = [...pool].sort((a, b) => b.score - a.score);
	for (let i = 0; picks.length < 34 && i < pool.length; i++) {
		for (const w of [byScore[i], byRare[i]]) {
			const k = w?.word.toLowerCase();
			if (k && !seen.has(k) && picks.length < 34) {
				seen.add(k);
				picks.push(w.word);
			}
		}
	}
	const [meaning, ...slang] = await Promise.all([urban(word), ...picks.map((t) => urban(t))]);
	const payload = { word, meaning, perfect: p, near: n, urban: slang.filter((s): s is Slang => !!s) };
	cache.set(word, payload);
	return payload;
}
