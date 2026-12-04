import React, { useRef, useState } from "react";
import { AI_PAUSED_CODES, AiError, askAi } from "./ai-client";
import { key, Results } from "./organize";

type Line = { word: string; before: string; after: string };

const PER_BATCH = 25;

const SYSTEM = `You are a songwriting assistant inside a rhyming dictionary app.
You write single example lyric lines in natural, everyday English that make complete sense on their own.
Rules:
- Each line uses exactly ONE rhyme word from the list you are given, and that word ends the line.
- Never use the same rhyme word twice, and never use two forms of one word (beat and beats count as the same).
- Every line must be completely different: a different subject, image and sentence shape. Do not start two lines with the same word.
- Do not lean on the same filler words over and over (avoid repeating words like "night", "heart", "baby", "grind" across lines).
- Each line is one full sentence of 8 to 16 words, clean enough for any audience.
Reply in JSON only: {"lines":[{"word":"<rhyme word from the list>","line":"<the full sentence>"}]}`;

function candidates(r: Results, taken: Set<string>): string[] {
	const all = [
		...r.perfect.flatMap((g) => g.words.map((w) => w.word)),
		...r.phrases.map((w) => w.word),
		...r.near.map((w) => w.word),
		...r.urban.map((u) => u.term),
	];
	return all.filter((w) => !taken.has(key(w))).slice(0, 220);
}

function split(line: string, word: string): Line | null {
	const i = line.toLowerCase().lastIndexOf(word.toLowerCase());
	if (i < 0) return null;
	return { word: line.slice(i, i + word.length), before: line.slice(0, i), after: line.slice(i + word.length) };
}

export function AiLines({ word, r }: { word: string; r: Results }) {
	const [lines, setLines] = useState<Line[]>([]);
	const [busy, setBusy] = useState(false);
	const [note, setNote] = useState<string | null>(null);
	const [paused, setPaused] = useState(false);
	const used = useRef(new Set<string>([key(word), ...r.sentences.map((s) => key(s.word))]));
	const openers = useRef(new Set<string>());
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
			const text = await askAi(
				[
					{ role: "system", content: SYSTEM },
					{
						role: "user",
						content: `Searched word: "${word}".\nWrite ${Math.min(PER_BATCH, pool.length)} lines, each ending with a different word from this list:\n${pool.join(", ")}`,
					},
				],
				{ json: true, maxTokens: 2048 },
			);
			let parsed: { lines?: { word?: unknown; line?: unknown }[] } = {};
			try {
				parsed = JSON.parse(text);
			} catch {
				parsed = {};
			}
			const allowed = new Set(pool.map((w) => key(w)));
			const fresh: Line[] = [];
			for (const item of parsed.lines || []) {
				if (typeof item.word !== "string" || typeof item.line !== "string") continue;
				const k = key(item.word);
				const opener = item.line.trim().split(/\s+/)[0]?.toLowerCase() ?? "";
				// Enforce the no-repeat rule here too, whatever the reply says.
				if (!allowed.has(k) || used.current.has(k) || openers.current.has(opener)) continue;
				const parts = split(item.line.trim().slice(0, 240), item.word);
				if (!parts) continue;
				used.current.add(k);
				openers.current.add(opener);
				fresh.push(parts);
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
