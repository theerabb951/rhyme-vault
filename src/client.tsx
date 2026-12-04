import React, { useRef, useState } from "react";
import { createRoot } from "react-dom/client";
import { Empty, ErrorStrip, Loading } from "./ui";
import { organize, Results, Payload } from "./organize";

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
			const res = await fetch(`./api/rhymes?word=${encodeURIComponent(word)}`);
			const data = await res.json();
			if (!res.ok) throw new Error(data.error || "Search failed.");
			setResults(organize(data as Payload));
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
				<div className="wide">Rhymes from the Datamuse word library · slang and meanings from Urban Dictionary.</div>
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

			<div className="columns">
				<div className="stack">
					{r.urban.length ? (
						<section id="urban" className="panel c-urban">
							<h3>Urban slang that rhymes</h3>
							<ul className="slang-list">
								{r.urban.map((u) => (
									<li key={u.term} className="slang">
										<button type="button" className="slang-term" onClick={() => onPick(u.term)}>
											{u.term}
										</button>
										<span className="votes">{u.thumbs.toLocaleString()} upvotes</span>
										<p>{u.definition}</p>
										{u.example ? <p className="example">“{u.example}”</p> : null}
									</li>
								))}
							</ul>
						</section>
					) : null}

					{r.sentences.length ? (
						<section id="sentences" className="panel c-sentences">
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
				</div>

				<div className="stack">
					{r.perfect.length ? (
						<section id="perfect" className="panel c-perfect">
							<h3>Perfect rhymes</h3>
							{r.perfect.map((g) => (
								<div key={g.syllables} className="syl">
									<h4>
										{g.syllables} syllable{g.syllables > 1 ? "s" : ""}
									</h4>
									<WordCloud words={g.words.map((w) => w.word)} onPick={onPick} />
								</div>
							))}
						</section>
					) : null}

					{r.phrases.length ? (
						<section id="phrases" className="panel c-phrases">
							<h3>Phrases</h3>
							<WordCloud words={r.phrases.map((w) => w.word)} onPick={onPick} />
						</section>
					) : null}

					{r.near.length ? (
						<section id="near" className="panel c-near">
							<h3>Near rhymes</h3>
							<WordCloud words={r.near.map((w) => w.word)} onPick={onPick} />
						</section>
					) : null}
				</div>
			</div>
		</div>
	);
}

function WordCloud({ words, onPick }: { words: string[]; onPick: (w: string) => void }) {
	return (
		<div className="cloud">
			{words.map((w) => (
				<button key={w} type="button" className="word" onClick={() => onPick(w)} title={`Search rhymes for ${w}`}>
					{w}
				</button>
			))}
		</div>
	);
}

const container = document.getElementById("root");
if (container) {
	createRoot(container).render(<App />);
}
