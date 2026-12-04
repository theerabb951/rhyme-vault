import React, { useRef, useState } from "react";
import { AI_PAUSED_CODES, AiError, askAi } from "./ai-client";
import { key, Results } from "./organize";

type Line = { word: string; before: string; after: string };

const PER_BATCH = 25;

const SYSTEM = `You are a skilled songwriter inside a rhyming dictionary app.
You write single lyric lines in natural, everyday English. Every line must make complete, logical sense to a normal reader.

THE MOST IMPORTANT RULE: the rhyme word is the VERY LAST word of the line. Nothing comes after it except one punctuation mark.

Other rules:
- Each line uses ONE rhyme word from the list, used with its real, normal meaning and in a grammatically correct way.
- Only pick words that fit naturally. Skip any word that is obscure, a name, or that you cannot use sensibly. Fewer good lines beat many bad ones.
- Never use the same rhyme word twice, and never two forms of one word (beat and beats count as the same).
- Every line has a different subject and image, and no two lines start with the same word.
- Each line is one full sentence of 7 to 15 words, clean enough for any audience.

Good (word "apart"): "We grew up on the same block, but life pulled us apart."
Good (word "start"): "Every big dream needs a small and scary start."
Bad (word "start"): "We start again tomorrow morning." (the word is not at the end)
Bad (word "descartes"): "I wrote this verse to tell you about the descartes." (makes no sense)
Bad (word "insert"): "Turn the speakers up and let the whole room insert." (wrong meaning, no sense)

Before replying, reread every line and drop any that does not end on its word or does not make sense.
Reply in JSON only: {"lines":[{"word":"<rhyme word from the list>","line":"<the full sentence>"}]}`;

function candidates(r: Results, taken: Set<string>): string[] {
	const byFreq = (list: { word: string; freq: number }[]) =>
		list.filter((w) => w.freq >= 2 && /^[a-z][a-z' -]*$/.test(w.word)).sort((a, b) => b.freq - a.freq).map((w) => w.word);
	// True rhymes first, everyday words only, so the writer is not pushed into odd ones.
	// Single words only: phrases like "fine art" and "graphic art" would end lines on the same word.
	// Many true rhymes sit in the slang list, so offer those before the looser near rhymes.
	const slang = r.urban.map((u) => u.term.toLowerCase()).filter((t) => /^[a-z]+$/.test(t));
	const all = [...byFreq(r.perfect.flatMap((g) => g.words)), ...slang, ...byFreq(r.near)].filter((w) => !w.includes(" "));
	return all.filter((w) => !taken.has(key(w))).slice(0, 70);
}

// Pull every line out of the reply, even when the JSON is cut short or shaped differently.
function extractLines(text: string): string[] {
	try {
		const parsed = JSON.parse(text);
		const list = Array.isArray(parsed) ? parsed : parsed?.lines;
		if (Array.isArray(list)) {
			return list.map((it: unknown) => (typeof it === "string" ? it : (it as { line?: unknown })?.line)).filter((l): l is string => typeof l === "string");
		}
	} catch {
		// fall through to the forgiving scan
	}
	const out: string[] = [];
	const re = /"line"\s*:\s*"((?:[^"\\]|\\.)*)"/g;
	let m: RegExpExecArray | null;
	while ((m = re.exec(text))) out.push(m[1].replace(/\\"/g, '"').replace(/\\n/g, " "));
	return out;
}

function lastWord(line: string): string {
	let end = line.length;
	while (end > 0 && TRAILING.has(line[end - 1])) end--;
	const words = line.slice(0, end).split(/\s+/);
	return words[words.length - 1] || "";
}

const TRAILING = new Set([" ", ".", "!", "?", ",", ";", ":", '"', "'", "”", "’", "…", ")", "-"]);

// Accept a line only when its rhyme word is the last word, followed by nothing but punctuation.
function split(line: string, word: string): Line | null {
	let end = line.length;
	while (end > 0 && TRAILING.has(line[end - 1])) end--;
	const start = end - word.length;
	if (start <= 0) return null;
	if (line.slice(start, end).toLowerCase() !== word.toLowerCase()) return null;
	if (!/\s/.test(line[start - 1])) return null;
	return { before: line.slice(0, start), word: line.slice(start, end), after: line.slice(end).trim() || "." };
}

export function AiLines({ word, r }: { word: string; r: Results }) {
	const [lines, setLines] = useState<Line[]>([]);
	const [busy, setBusy] = useState(false);
	const [note, setNote] = useState<string | null>(null);
	const [paused, setPaused] = useState(false);
	const used = useRef(new Set<string>([key(word), ...r.sentences.map((s) => key(s.word))]));
	const heading = useRef<HTMLHeadingElement>(null);

	async function write() {
		const pool = candidates(r, used.current);
		if (!pool.length) {
			setNote("Every rhyme for this word has been used. Search another word for fresh lines.");
			return;
		}
		setBusy(true);
		setNote(null);
		try {
			const fresh: Line[] = [];
			// Ask once more with the words left over when too few lines pass the checks.
			for (let round = 0; round < 2 && fresh.length < 12; round++) {
				const left = round === 0 ? pool : candidates(r, used.current);
				if (!left.length) break;
				const text = await askAi(
					[
						{ role: "system", content: SYSTEM },
						{
							role: "user",
							content: `Searched word: "${word}".\nWrite ${Math.min(PER_BATCH, left.length)} lines. Each line must END with a different word from this list, and must make sense:\n${left.join(", ")}`,
						},
					],
					{ json: true, maxTokens: 3500 },
				);
				const allowed = new Set(left.map((w) => key(w)));
				for (const raw of extractLines(text)) {
					const line = raw.trim().slice(0, 240);
					const end = lastWord(line);
					const k = key(end);
					// The line must end on an unused rhyme from the list, whatever the reply claims.
					if (!allowed.has(k) || used.current.has(k)) continue;
					const parts = split(line, end);
					if (!parts) continue;
					used.current.add(k);
					fresh.push(parts);
				}
			}
			if (!fresh.length) setNote("The writer came back empty that time. Press the button to try again.");
			setLines((prev) => [...prev, ...fresh]);
			if (!lines.length) requestAnimationFrame(() => heading.current?.scrollIntoView({ block: "start", behavior: "smooth" }));
		} catch (e) {
			const code = e instanceof AiError ? e.code : "unavailable";
			if (AI_PAUSED_CODES.includes(code)) {
				setPaused(true);
				setNote("The AI writer is resting for now. The ready-made sentences and every rhyme list below still work.");
			} else if (code === "rate_limited") setNote("Lots of requests right now. Try again in a minute.");
			else if (code === "content_refused") setNote("The writer could not do that one. Try another word.");
			else setNote("The AI writer is unavailable right now. Try again shortly.");
		} finally {
			setBusy(false);
		}
	}

	return (
		<section className="ai-lines c-ai" aria-live="polite">
			<div className="ai-head">
				<h3 ref={heading}>
					AI rhyme writer {lines.length ? <span className="ai-count">{lines.length} lines</span> : null}
				</h3>
				{!paused ? (
					<button type="button" className="btn ai-btn" onClick={write} disabled={busy}>
						{busy ? "Writing…" : lines.length ? `Write ${PER_BATCH} more` : `Write ${PER_BATCH} lines for “${word}”`}
					</button>
				) : null}
			</div>
			{!lines.length && !busy && !note ? (
				<p className="ai-hint">Fresh lyric lines, each ending on a different rhyme. No word is used twice, even when you ask for more.</p>
			) : null}
			{lines.length ? (
				<ol className="lines ai-list">
					{lines.map((l) => (
						<li key={key(l.word)}>
							{l.before}
							<mark>{l.word}</mark>
							{l.after}
						</li>
					))}
				</ol>
			) : null}
			{busy ? <p className="ai-hint">Thinking…</p> : null}
			{note ? <p className="ai-hint">{note}</p> : null}
		</section>
	);
}
