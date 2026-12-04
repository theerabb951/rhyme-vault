import React, { useRef, useState } from "react";
import { createRoot } from "react-dom/client";
import { Empty, ErrorStrip, Loading } from "./ui";
import { organize, Results } from "./organize";
import { lookup } from "./lookup";
import { AiLines } from "./ai-lines";
import { VerseWriter } from "./verse-writer";

const STARTERS = ["flow", "money", "midnight", "hustle", "heart", "city"];
const SECTIONS = [
	{ id: "urban", label: "Urban slang" },
	{ id: "sentences", label: "Sentences" },
	{ id: "perfect", label: "Perfect rhymes" },
	{ id: "phrases", label: "Phrases" },
	{ id: "near", label: "Near rhymes" },
];

function App() {
	const [query, setQuery] = useState("");
	const [searched, setSearched] = useState("");
	const [results, setResults] = useState<Results | null>(null);
	const [loading, setLoading] = useState(false);
	const [error, setError] = useState<string | null>(null);
	const top = useRef<HTMLDivElement>(null);

	async function search(term: string) {
		const word = term.trim();
		if (!word) return;
		setQuery(word);
		setSearched(word);
		setLoading(true);
		setError(null);
		setResults(null);
		try {
			setResults(organize(await lookup(word)));
			setTimeout(() => top.current?.scrollIntoView({ block: "start", behavior: "smooth" }), 50);
		} catch (e) {
			setError(e instanceof Error ? e.message : "Search failed. Try again.");
		} finally {
			setLoading(false);
		}
	}

	return (
		<>
			<header className="hero">
				<div className="wave" aria-hidden="true">
					{Array.from({ length: 18 }).map((_, i) => (
						<span key={i} style={{ animationDelay: `${i * 0.08}s` }} />
					))}
				</div>
				<div className="wide hero-inner">
					<p className="brand">
						Rhyme<b>Vault</b>
					</p>
					<h1>Find the word that lands.</h1>
					<p className="lede">Rhymes, street slang and ready-to-use lines. Every word shows up once, never twice.</p>
					<form
						className="search"
						onSubmit={(e) => {
							e.preventDefault();
							search(query);
						}}
					>
						<label htmlFor="q" className="sr-only">
							Word or phrase to rhyme
						</label>
						<input
							id="q"
							className="search-input"
							value={query}
							onChange={(e) => setQuery(e.target.value)}
							placeholder="Find your rhyme…"
							autoComplete="off"
							maxLength={60}
						/>
						<button className="search-btn" type="submit" disabled={loading}>
							Search
						</button>
					</form>
					<div className="starters">
						<span>Try</span>
						{STARTERS.map((s) => (
							<button key={s} type="button" className="chip" onClick={() => search(s)}>
								{s}
							</button>
						))}
					</div>
				</div>
			</header>

			<main className="wide results" ref={top}>
				{loading ? <Loading label={`Digging through the vault for “${searched}”…`} /> : null}
				{error ? <ErrorStrip message={error} onRetry={() => search(searched)} /> : null}
				{!loading && !error && !results ? (
					<Empty title="Search a word or a phrase" hint="Results come back in five sections, with zero repeats between them." />
				) : null}
				{results ? <ResultsView word={searched} r={results} onPick={search} /> : null}
			</main>

			<footer className="foot">
				<div className="wide">Rhymes from the Datamuse and RhymeBrain word libraries · slang and meanings from Urban Dictionary.</div>
			</footer>
		</>
	);
}

function ResultsView({ word, r, onPick }: { word: string; r: Results; onPick: (w: string) => void }) {
	const counts: Record<string, number> = {
		urban: r.urban.length,
		sentences: r.sentences.length,
		perfect: r.perfect.reduce((n, g) => n + g.words.length, 0),
		phrases: r.phrases.length,
		near: r.near.length,
	};
	if (r.total === 0) {
		return <Empty title={`Nothing rhymes with “${word}” in the vault`} hint="Check the spelling, or try a shorter word." />;
	}
	return (
		<div className="stack">
			<div className="summary">
				<h2>
					{r.total} unique words for <span className="target">{word}</span>
				</h2>
				<nav className="jump" aria-label="Jump to section">
					{SECTIONS.filter((s) => counts[s.id] > 0).map((s) => (
						<a key={s.id} href={`#${s.id}`} className={`jump-link c-${s.id}`}>
							{s.label} <span>{counts[s.id]}</span>
						</a>
					))}
				</nav>
			</div>

			{r.meaning ? (
				<section className="meaning">
					<h3>What “{r.meaning.term}” means on the street</h3>
					<p>{r.meaning.definition}</p>
					{r.meaning.example ? <p className="example">“{r.meaning.example}”</p> : null}
				</section>
			) : null}

			<AiLines key={word} word={word} r={r} />
			<VerseWriter key={`v-${word}`} word={word} r={r} />

			<div className="brackets">
				{r.sentences.length ? (
					<section id="sentences" className="bracket wide-bracket c-sentences">
						<h3>Complete sentences</h3>
						<ol className="lines">
							{r.sentences.map((s) => (
								<li key={s.word}>
									{s.before}
									<mark>{s.word}</mark>
									{s.after}
								</li>
							))}
						</ol>
					</section>
				) : null}

				{chunk(r.urban, SLANG_PER_BRACKET).map((part, i) => (
					<section key={`u${i}`} id={i === 0 ? "urban" : undefined} className="bracket c-urban">
						<h3>Urban slang{i > 0 ? " (cont.)" : ""}</h3>
						<ul className="slang-list">
							{part.map((u) => (
								<li key={u.term} className="slang" title={u.definition}>
									<button type="button" className="slang-term" onClick={() => onPick(u.term)}>
										{u.term}
									</button>
									<p>{u.definition}</p>
								</li>
							))}
						</ul>
					</section>
				))}

				{r.perfect.map((g, gi) =>
					chunk(g.words.map((w) => w.word), WORDS_PER_BRACKET).map((part, i) => (
						<Bracket
							key={`p${g.syllables}-${i}`}
							id={gi === 0 && i === 0 ? "perfect" : undefined}
							tone="c-perfect"
							title={`${g.syllables} syllable${g.syllables > 1 ? "s" : ""}${i > 0 ? " (cont.)" : ""}`}
							words={part}
							onPick={onPick}
						/>
					)),
				)}

				{chunk(r.phrases.map((w) => w.word), WORDS_PER_BRACKET).map((part, i) => (
					<Bracket
						key={`ph${i}`}
						id={i === 0 ? "phrases" : undefined}
						tone="c-phrases"
						title={`Phrases${i > 0 ? " (cont.)" : ""}`}
						words={part}
						onPick={onPick}
					/>
				))}

				{chunk(r.near.map((w) => w.word), WORDS_PER_BRACKET).map((part, i) => (
					<Bracket
						key={`n${i}`}
						id={i === 0 ? "near" : undefined}
						tone="c-near"
						title={`Near rhymes${i > 0 ? " (cont.)" : ""}`}
						words={part}
						onPick={onPick}
					/>
				))}
			</div>
		</div>
	);
}

const WORDS_PER_BRACKET = 30;
const SLANG_PER_BRACKET = 10;

function chunk<T>(list: T[], size: number): T[][] {
	const out: T[][] = [];
	for (let i = 0; i < list.length; i += size) out.push(list.slice(i, i + size));
	return out;
}

function Bracket(props: { id?: string; tone: string; title: string; words: string[]; onPick: (w: string) => void }) {
	return (
		<section id={props.id} className={`bracket ${props.tone}`}>
			<h3>{props.title}</h3>
			<ul className="bracket-list">
				{props.words.map((w) => (
					<li key={w}>
						<button type="button" className="word" onClick={() => props.onPick(w)} title={`Search rhymes for ${w}`}>
							{w}
						</button>
					</li>
				))}
			</ul>
		</section>
	);
}

const container = document.getElementById("root");
if (container) {
	createRoot(container).render(<App />);
}
