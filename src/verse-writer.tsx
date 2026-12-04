import React, { useRef, useState } from "react";
import { AI_PAUSED_CODES, AiError, askAi } from "./ai-client";
import { key, Results } from "./organize";

type Scheme = { id: string; label: string; pattern: string };
type Verse = { title: string; scheme: string; lines: string[] };

const SCHEMES: Scheme[] = [
	{ id: "AABB", label: "AABB couplets", pattern: "AABB" },
	{ id: "ABAB", label: "ABAB alternating", pattern: "ABAB" },
	{ id: "ABBA", label: "ABBA enclosed", pattern: "ABBA" },
	{ id: "AAAA", label: "AAAA every bar", pattern: "AAAA" },
	{ id: "ABCB", label: "ABCB ballad", pattern: "ABCB" },
	{ id: "AABA", label: "AABA", pattern: "AABA" },
	{ id: "AAXA", label: "AAXA tag line", pattern: "AAXA" },
	{ id: "AABCCB", label: "AABCCB tail rhyme", pattern: "AABCCB" },
	{ id: "ABABCC", label: "ABABCC sestet", pattern: "ABABCC" },
];

const ATTITUDES = [
	"Aggressive", "Intellectual", "Joking", "Confident", "Braggadocious", "Romantic", "Flirty", "Heartbroken",
	"Dark", "Sad", "Hype", "Motivational", "Conscious", "Sarcastic", "Nostalgic", "Spiritual",
	"Rebellious", "Chill", "Paranoid", "Grateful", "Menacing", "Playful", "Philosophical", "Vengeful",
];

const STYLES = [
	"Any", "Boom bap", "Trap", "Drill", "Battle rap", "Conscious rap", "R&B", "Pop", "Country", "Rock",
	"Spoken word", "Gospel", "Reggaeton feel", "Afrobeats feel", "Old school", "Emo rap",
];

const TECHNIQUES = [
	"Internal rhymes", "Multisyllable rhymes", "Punchlines", "Wordplay & double meanings", "Similes & metaphors",
	"Alliteration", "Storytelling", "Vivid imagery", "Call and response", "Slang heavy",
];

const PERSPECTIVES = ["First person (I)", "Second person (you)", "Third person (they)", "We / crew"];
const BARS = [4, 8, 12, 16];
const COUNTS = [2, 3, 4];

const SYSTEM = `You are an expert lyricist and ghostwriter inside a rhyming dictionary app.
You write complete verses that read naturally, make full logical sense line by line, and follow the requested rhyme scheme exactly.

Rules:
- Every line is a complete, sensible thought in natural English, 6 to 16 words.
- Follow the rhyme scheme letters exactly: lines with the same letter rhyme at their LAST word, different letters do not rhyme. X means a free line with no rhyme.
- The A rhyme of every verse uses rhymes of the searched word, picked from the supplied list when possible.
- ZERO REPEATS: no word may end two lines anywhere in the reply, across all verses, and never two forms of one word (beat and beats count as the same). Never end a line with any word in the "already used" list.
- Do not lean on the same word over and over inside lines either. Every line brings a new image.
- Each verse has its own angle and a short title of 2 to 5 words.
- No slurs or hateful content.
- Reread every verse before replying and fix any line that breaks the scheme, repeats an end word or does not make sense.
Reply in JSON only: {"verses":[{"title":"...","scheme":"<scheme letters>","lines":["line 1","line 2"]}]}`;

const TRAILING = /[\s.!?,;:"'”’…)\-]+$/;

function endWord(line: string): string {
	const words = line.replace(TRAILING, "").split(/\s+/);
	return (words[words.length - 1] || "").replace(/^[^a-zA-Z]+/, "");
}

function rhymePool(r: Results): string[] {
	const byFreq = (list: { word: string; freq: number }[]) =>
		list.filter((w) => w.freq >= 1.5 && /^[a-z]+$/.test(w.word)).sort((a, b) => b.freq - a.freq).map((w) => w.word);
	return [...byFreq(r.perfect.flatMap((g) => g.words)), ...byFreq(r.near)].slice(0, 90);
}

function parseVerses(text: string): Verse[] {
	try {
		const parsed = JSON.parse(text);
		const list = Array.isArray(parsed) ? parsed : parsed?.verses;
		if (!Array.isArray(list)) return [];
		return list
			.map((v: { title?: unknown; scheme?: unknown; lines?: unknown }) => ({
				title: typeof v?.title === "string" ? v.title.slice(0, 60) : "Untitled",
				scheme: typeof v?.scheme === "string" ? v.scheme.toUpperCase().replace(/[^A-Z]/g, "") : "",
				lines: Array.isArray(v?.lines) ? v.lines.filter((l): l is string => typeof l === "string").map((l) => l.trim().slice(0, 200)) : [],
			}))
			.filter((v) => v.lines.length >= 2);
	} catch {
		return [];
	}
}

function Chips({
	label,
	options,
	selected,
	onToggle,
}: {
	label: string;
	options: string[];
	selected: string[];
	onToggle: (o: string) => void;
}) {
	return (
		<fieldset className="vw-group">
			<legend>{label}</legend>
			<div className="vw-chips">
				{options.map((o) => (
					<button
						key={o}
						type="button"
						className="vw-chip"
						aria-pressed={selected.includes(o)}
						onClick={() => onToggle(o)}
					>
						{o}
					</button>
				))}
			</div>
		</fieldset>
	);
}

export function VerseWriter({ word, r }: { word: string; r: Results }) {
	const [schemes, setSchemes] = useState<string[]>(["Mix it up"]);
	const [attitudes, setAttitudes] = useState<string[]>(["Confident"]);
	const [style, setStyle] = useState("Any");
	const [techniques, setTechniques] = useState<string[]>(["Internal rhymes"]);
	const [perspective, setPerspective] = useState(PERSPECTIVES[0]);
	const [bars, setBars] = useState(8);
	const [count, setCount] = useState(3);
	const [clean, setClean] = useState(true);
	const [topic, setTopic] = useState("");
	const [verses, setVerses] = useState<Verse[]>([]);
	const [busy, setBusy] = useState(false);
	const [note, setNote] = useState<string | null>(null);
	const [paused, setPaused] = useState(false);
	const [copied, setCopied] = useState<number | null>(null);
	const used = useRef(new Set<string>());
	const results = useRef<HTMLDivElement>(null);

	const toggleScheme = (s: string) => {
		if (s === "Mix it up") return setSchemes(["Mix it up"]);
		setSchemes((prev) => {
			const rest = prev.filter((p) => p !== "Mix it up");
			const next = rest.includes(s) ? rest.filter((p) => p !== s) : [...rest, s];
			return next.length ? next : ["Mix it up"];
		});
	};
	const toggleIn = (setter: React.Dispatch<React.SetStateAction<string[]>>, max: number) => (o: string) =>
		setter((prev) => (prev.includes(o) ? prev.filter((p) => p !== o) : prev.length >= max ? [...prev.slice(1), o] : [...prev, o]));

	function schemePlan(): string[] {
		const chosen = schemes.includes("Mix it up") ? SCHEMES : SCHEMES.filter((s) => schemes.includes(s.label));
		const shuffled = [...chosen].sort(() => Math.random() - 0.5);
		return Array.from({ length: count }, (_, i) => shuffled[i % shuffled.length].pattern);
	}

	async function write() {
		setBusy(true);
		setNote(null);
		try {
			const fresh: Verse[] = [];
			for (let round = 0; round < 2 && fresh.length === 0; round++) {
				const plan = schemePlan();
				const pool = rhymePool(r).filter((w) => !used.current.has(key(w)));
				const brief = [
					`Searched word: "${word}".`,
					`Write ${count} verses of ${bars} lines each.`,
					`Rhyme scheme for each verse, repeated down the verse: ${plan.map((p, i) => `verse ${i + 1} = ${p}`).join("; ")}.`,
					`Attitude: ${attitudes.length ? attitudes.join(" + ") : "natural"}.`,
					`Style: ${style === "Any" ? "any fitting style" : style}.`,
					`Perspective: ${perspective}.`,
					techniques.length ? `Techniques to show off: ${techniques.join(", ")}.` : "",
					topic.trim() ? `Topic: ${topic.trim()}.` : "Pick a fresh topic that suits the word and attitude.",
					clean ? "Keep it clean: no swearing." : "Mild swearing is fine when it fits, but no slurs.",
					`Rhymes of the searched word to use for A lines: ${pool.join(", ")}.`,
					used.current.size ? `Already used, never end a line with these: ${[...used.current].slice(-200).join(", ")}.` : "",
				]
					.filter(Boolean)
					.join("\n");
				const text = await askAi(
					[
						{ role: "system", content: SYSTEM },
						{ role: "user", content: brief },
					],
					{ json: true, maxTokens: 6000 },
				);
				const batchEnds = new Set<string>();
				parseVerses(text).forEach((v, i) => {
					const ends = v.lines.map((l) => key(endWord(l)));
					// Drop a verse that would repeat an end word already on the page.
					if (ends.some((e, j) => !e || used.current.has(e) || batchEnds.has(e) || ends.indexOf(e) !== j)) return;
					ends.forEach((e) => batchEnds.add(e));
					fresh.push({ ...v, scheme: plan[i] || v.scheme || "AABB" });
				});
				batchEnds.forEach((e) => used.current.add(e));
			}
			if (!fresh.length) setNote("The writer could not finish clean verses that time. Press the button to try again.");
			setVerses((prev) => [...fresh, ...prev]);
			if (fresh.length) requestAnimationFrame(() => results.current?.scrollIntoView({ block: "start", behavior: "smooth" }));
		} catch (e) {
			const code = e instanceof AiError ? e.code : "unavailable";
			if (AI_PAUSED_CODES.includes(code)) {
				setPaused(true);
				setNote("The verse writer is resting for now. The rhyme lists and sentences still work.");
			} else if (code === "rate_limited") setNote("Lots of requests right now. Try again in a minute.");
			else if (code === "content_refused") setNote("The writer could not do that one. Try another attitude or topic.");
			else setNote("The verse writer is unavailable right now. Try again shortly.");
		} finally {
			setBusy(false);
		}
	}

	async function copy(i: number, v: Verse) {
		try {
			await navigator.clipboard.writeText(`${v.title}\n${v.lines.join("\n")}`);
			setCopied(i);
			setTimeout(() => setCopied(null), 1500);
		} catch {
			setNote("Copying is blocked in this browser. Select the verse text to copy it.");
		}
	}

	return (
		<section className="ai-lines verse-writer" aria-live="polite">
			<div className="ai-head">
				<h3>Verse writer</h3>
				<span className="ai-count">{verses.length ? `${verses.length} verses` : `for “${word}”`}</span>
			</div>

			<details className="vw-panel" open>
				<summary>Fine-tune the verses</summary>
				<Chips
					label="Rhyme scheme (pick one or more)"
					options={["Mix it up", ...SCHEMES.map((s) => s.label)]}
					selected={schemes}
					onToggle={toggleScheme}
				/>
				<Chips label="Attitude (up to 3)" options={ATTITUDES} selected={attitudes} onToggle={toggleIn(setAttitudes, 3)} />
				<Chips label="Style" options={STYLES} selected={[style]} onToggle={setStyle} />
				<Chips label="Techniques (up to 4)" options={TECHNIQUES} selected={techniques} onToggle={toggleIn(setTechniques, 4)} />
				<div className="vw-row">
					<label className="field">
						<span>Point of view</span>
						<select className="input" value={perspective} onChange={(e) => setPerspective(e.target.value)}>
							{PERSPECTIVES.map((p) => (
								<option key={p}>{p}</option>
							))}
						</select>
					</label>
					<label className="field">
						<span>Bars per verse</span>
						<select className="input" value={bars} onChange={(e) => setBars(Number(e.target.value))}>
							{BARS.map((b) => (
								<option key={b} value={b}>
									{b} bars
								</option>
							))}
						</select>
					</label>
					<label className="field">
						<span>Verses at a time</span>
						<select className="input" value={count} onChange={(e) => setCount(Number(e.target.value))}>
							{COUNTS.map((c) => (
								<option key={c} value={c}>
									{c} verses
								</option>
							))}
						</select>
					</label>
					<label className="field">
						<span>Language</span>
						<select className="input" value={clean ? "clean" : "gritty"} onChange={(e) => setClean(e.target.value === "clean")}>
							<option value="clean">Clean</option>
							<option value="gritty">Gritty (mild swearing)</option>
						</select>
					</label>
				</div>
				<label className="field">
					<span>Topic (optional)</span>
					<input
						className="input"
						value={topic}
						maxLength={120}
						placeholder="e.g. coming up from nothing, a summer love, proving doubters wrong"
						onChange={(e) => setTopic(e.target.value)}
					/>
				</label>
			</details>

			{!paused ? (
				<button type="button" className="btn ai-btn vw-go" onClick={write} disabled={busy}>
					{busy ? "Writing verses…" : verses.length ? `Write ${count} more verses` : `Write ${count} verses`}
				</button>
			) : null}
			{busy ? <p className="ai-hint">Writing {count} verses of {bars} bars. This can take up to half a minute.</p> : null}
			{note ? <p className="ai-hint">{note}</p> : null}
			{!verses.length && !busy && !note ? (
				<p className="ai-hint">Each batch uses different rhyme schemes, and no word ends two lines anywhere, even across batches.</p>
			) : null}

			{verses.length ? (
				<div className="vw-verses" ref={results}>
					{verses.map((v, i) => (
						<article className="vw-verse" key={`${v.title}-${i}`}>
							<header>
								<strong>{v.title}</strong>
								<span className="vw-scheme">{v.scheme}</span>
								<button type="button" className="vw-copy" onClick={() => copy(i, v)}>
									{copied === i ? "Copied" : "Copy"}
								</button>
							</header>
							<ol>
								{v.lines.map((l, j) => {
									const end = endWord(l);
									const at = l.toLowerCase().lastIndexOf(end.toLowerCase());
									const letter = v.scheme[j % v.scheme.length] || "";
									return (
										<li key={j}>
											<span className={`vw-letter l-${letter}`}>{letter}</span>
											<span>
												{at >= 0 ? (
													<>
														{l.slice(0, at)}
														<mark className={`l-${letter}`}>{l.slice(at, at + end.length)}</mark>
														{l.slice(at + end.length)}
													</>
												) : (
													l
												)}
											</span>
										</li>
									);
								})}
							</ol>
						</article>
					))}
				</div>
			) : null}
		</section>
	);
}
