import { DurableObject } from "cloudflare:workers";

type DmWord = { word: string; score?: number; numSyllables?: number; tags?: string[] };

const UA = { "User-Agent": "RhymeVault/1.0" };

function clean(text: string, max: number): string {
	const t = (text || "").replace(/\[|\]/g, "").replace(/\r/g, "").replace(/\n{2,}/g, "\n").trim();
	return t.length > max ? t.slice(0, max).replace(/\s+\S*$/, "") + "…" : t;
}

async function datamuse(query: string): Promise<DmWord[]> {
	try {
		const res = await fetch(`https://api.datamuse.com/words?${query}`, { headers: UA, signal: AbortSignal.timeout(8000) });
		if (!res.ok) return [];
		return (await res.json()) as DmWord[];
	} catch {
		return [];
	}
}

async function urban(term: string) {
	try {
		const res = await fetch(`https://api.urbandictionary.com/v0/define?term=${encodeURIComponent(term)}`, {
			headers: UA,
			signal: AbortSignal.timeout(7000),
		});
		if (!res.ok) return null;
		const data = (await res.json()) as { list?: { word: string; definition: string; example: string; thumbs_up: number; thumbs_down: number }[] };
		const list = (data.list || []).filter((d) => d.word.toLowerCase().trim() === term.toLowerCase().trim());
		if (!list.length) return null;
		list.sort((a, b) => b.thumbs_up - b.thumbs_down - (a.thumbs_up - a.thumbs_down));
		const top = list[0];
		if (top.thumbs_up < 15) return null;
		return {
			term: top.word,
			definition: clean(top.definition, 260),
			example: clean(top.example, 200),
			thumbs: top.thumbs_up,
		};
	} catch {
		return null;
	}
}

function slim(list: DmWord[]) {
	return list
		.filter((w) => /^[a-z' -]+$/i.test(w.word))
		.map((w) => ({
			word: w.word,
			score: w.score ?? 0,
			syllables: w.numSyllables ?? 0,
			pos: (w.tags || []).filter((t) => ["n", "v", "adj", "adv"].includes(t)),
			freq: Number((w.tags || []).find((t) => t.startsWith("f:"))?.slice(2) ?? 0),
		}));
}

export class App extends DurableObject {
	async fetch(request: Request): Promise<Response> {
		const url = new URL(request.url);

		if (url.pathname === "/api/rhymes") {
			const word = (url.searchParams.get("word") || "").trim().toLowerCase().slice(0, 60);
			if (!word || !/[a-z]/.test(word)) return Response.json({ error: "Type a word to search." }, { status: 400 });
			const q = encodeURIComponent(word);
			const [perfect, near] = await Promise.all([
				datamuse(`rel_rhy=${q}&max=1000&md=psf`),
				datamuse(`rel_nry=${q}&max=400&md=psf`),
			]);
			const p = slim(perfect);
			const n = slim(near);

			// Slang tends to live in the less common words, so check a mix of rare and common ones.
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
			return Response.json({
				word,
				meaning,
				perfect: p,
				near: n,
				urban: slang.filter(Boolean),
			});
		}

		return new Response("Not found", { status: 404 });
	}
}
