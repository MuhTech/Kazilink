/**
 * CV matching: compares the words in a CV with the words in a job listing.
 * Everything runs in the browser. The CV text is never sent anywhere.
 *
 * This is keyword overlap, not AI: a job scores higher when its title, tags and
 * description share more distinctive words and phrases with the CV.
 */

const STOP = new Set(
  (
    // English
    "a about above after again all also am an and any are as at be because been before being below between both but by can " +
    "could did do does doing down during each few for from further had has have having he her here hers him his how i if in " +
    "into is it its just me more most my no nor not now of off on once only or other our out over own same she should so some " +
    "such than that the their them then there these they this those through to too under until up very was we were what when " +
    "where which while who whom why will with would you your yours " +
    // Swahili
    "na ya wa kwa ni za la katika kuwa au pia kama hii huu hiki hizi hao yake yao wake wao sana kila ambao ambayo ambaye " +
    "lakini kwamba pamoja baada kabla hadi mimi wewe yeye sisi ninyi wao " +
    // CV and job-post filler that says nothing about fit
    "experience experienced skills skill work working worked job jobs position role team company ability able strong good " +
    "including etc responsible responsibilities required requirements preferred looking seeking candidate applicant " +
    "curriculum vitae resume cv references reference available request name address phone email mobile date birth born " +
    "years year month months present current university college school degree certificate professional summary objective " +
    "tanzania dar salaam"
  ).split(/\s+/),
);

const TOKEN_RE = /[a-z0-9][a-z0-9+#.]*/g;

interface Token {
  raw: string;
  stem: string;
  stop: boolean;
}

function stem(t: string): string {
  // Leave technical tokens such as "node.js", "c++" and "c#" untouched.
  if (/[^a-z]/.test(t)) return t;
  if (t.length > 5 && t.endsWith("ies")) return t.slice(0, -3) + "y";
  if (t.length > 4 && /(ch|sh|x|ss)es$/.test(t)) return t.slice(0, -2);
  if (t.length > 3 && t.endsWith("s") && !/(ss|us|is)$/.test(t)) return t.slice(0, -1);
  if (t.length > 5 && t.endsWith("ing")) return t.slice(0, -3);
  return t;
}

function tokenize(text: string): Token[] {
  const out: Token[] = [];
  for (const m of text.toLowerCase().match(TOKEN_RE) ?? []) {
    const raw = m.replace(/\.+$/, "");
    if (raw.length < 2 || /^\d+$/.test(raw)) continue;
    out.push({ raw, stem: stem(raw), stop: STOP.has(raw) });
  }
  return out;
}

function phrasesOf(tokens: Token[]): string[] {
  const out: string[] = [];
  for (let i = 0; i < tokens.length - 1; i++) {
    const a = tokens[i];
    const b = tokens[i + 1];
    if (!a.stop && !b.stop) out.push(`${a.stem} ${b.stem}`);
  }
  return out;
}

export interface CvProfile {
  terms: Set<string>;
  phrases: Set<string>;
}

export interface JobLike {
  title: string;
  tags?: string[] | null;
  description?: string | null;
}

export interface MatchResult {
  /** 0-100 */
  score: number;
  /** Words that appear in both the job and the CV, most important first. */
  terms: string[];
}

/** Returns null when the text has too few useful words to match against. */
export function buildCvProfile(text: string): CvProfile | null {
  const tokens = tokenize(text);
  const terms = new Set<string>();
  for (const t of tokens) if (!t.stop) terms.add(t.stem);
  if (terms.size < 8) return null;
  return { terms, phrases: new Set(phrasesOf(tokens)) };
}

const W_TITLE = 3;
const W_TAG = 2;
const W_DESC = 1;
const MAX_DESC_TERMS = 25;
const MIN_TOTAL_WEIGHT = 18;

interface JobTerm {
  raw: string;
  weight: number;
}

function jobTerms(job: JobLike): { terms: Map<string, JobTerm>; phrases: string[] } {
  const terms = new Map<string, JobTerm>();
  const add = (tokens: Token[], weight: number, limit = Infinity) => {
    const counts = new Map<string, { raw: string; n: number }>();
    for (const t of tokens) {
      if (t.stop) continue;
      const c = counts.get(t.stem);
      if (c) c.n += 1;
      else counts.set(t.stem, { raw: t.raw, n: 1 });
    }
    const ranked = [...counts.entries()].sort((a, b) => b[1].n - a[1].n).slice(0, limit);
    for (const [s, c] of ranked) {
      const prev = terms.get(s);
      if (!prev || prev.weight < weight) terms.set(s, { raw: c.raw, weight });
    }
  };

  const titleTokens = tokenize(job.title ?? "");
  const tagTokens = (job.tags ?? []).flatMap((t) => tokenize(t));
  add(titleTokens, W_TITLE);
  add(tagTokens, W_TAG);
  add(tokenize(job.description ?? "").slice(0, 600), W_DESC, MAX_DESC_TERMS);

  const phrases = [...phrasesOf(titleTokens), ...(job.tags ?? []).flatMap((t) => phrasesOf(tokenize(t)))];
  return { terms, phrases };
}

export function scoreJob(job: JobLike, profile: CvProfile): MatchResult {
  const { terms, phrases } = jobTerms(job);
  let total = 0;
  let matched = 0;
  const hits: { raw: string; weight: number }[] = [];
  for (const [s, t] of terms) {
    total += t.weight;
    if (profile.terms.has(s)) {
      matched += t.weight;
      hits.push({ raw: t.raw, weight: t.weight });
    }
  }
  // A phrase such as "project manager" or "data entry" appearing in both is a strong signal.
  const phraseHits = new Set(phrases.filter((p) => profile.phrases.has(p))).size;
  matched += Math.min(phraseHits, 3) * 4;

  const ratio = matched / Math.max(total, MIN_TOTAL_WEIGHT);
  const score = Math.round(100 * (1 - Math.exp(-3 * ratio)));
  hits.sort((a, b) => b.weight - a.weight);
  return { score: Math.min(100, score), terms: hits.slice(0, 5).map((h) => h.raw) };
}

/** Highest match first. Jobs with equal scores keep their original (newest-first) order. */
export function rankJobs<T extends JobLike>(
  jobs: T[],
  profile: CvProfile,
): { job: T; match: MatchResult }[] {
  return jobs
    .map((job, i) => ({ job, i, match: scoreJob(job, profile) }))
    .sort((a, b) => b.match.score - a.match.score || a.i - b.i)
    .map(({ job, match }) => ({ job, match }));
}
