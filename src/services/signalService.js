// ─── Signal Service ──────────────────────────────────────────────────────────
// Composites newsService articles into per-ticker {signal, confidence, rationale}.
// Keyword-based sentiment scoring + Loughran-McDonald financial lexicon (LM-01..05).
// Every returned envelope includes `disclaimer` for P-NW-7 / SIG-05 preparation.
//
// W-7 revision: Keyword lists are single-word tokens ONLY. Multi-word phrases like
// "beat estimates" or "strong buy" were removed because `\b` word boundaries cannot
// match them. Multi-word intent is captured indirectly via single-word tokens (e.g.,
// "beat" alone scores +1, which is the intent of "beat estimates").
//
// LM integration (Phase 9, LM-01..05):
//   - scoreSentiment returns { netScore, kwScore, lmScore, lexiconSource, lmCategories }
//   - netScore = kwScore + lmScore * LM_WEIGHT  (LM_WEIGHT = 2, finance-tuned boost)
//   - LM positive matches → +1 lmScore; LM negative/litigious → -1 lmScore
//   - uncertainty / modalStrong / modalWeak counted (lmCategories) but NOT scored for direction
//   - lexiconSource lists which dictionaries matched: ["keyword"|"loughran-mcdonald"|both|neither]
// Thresholds preserved: BULLISH_THRESHOLD = 2, BEARISH_THRESHOLD = -2.

import { readFileSync } from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { getNewsForTicker } from './newsService.js';
import { TRACKED_SYMBOLS } from '../config/constants.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const LM_PATH = path.join(__dirname, '..', 'data', 'loughran-mcdonald-lexicon.json');

// Load LM lexicon synchronously at module init. Plain JSON file (not ES module) —
// Pitfall 8: readFileSync avoids ESM cache-bust interactions with the test helper
// `freshSignalService(bust)` pattern in tests/signalService.test.mjs.
const LM = JSON.parse(readFileSync(LM_PATH, 'utf-8'));

export const LM_WEIGHT = 2;

export const DISCLAIMER = 'Not investment advice. Consult a licensed financial advisor before making investment decisions.';

// W-7: single-word tokens only. No whitespace or punctuation-joined phrases.
export const POSITIVE_KEYWORDS = [
  'surge', 'surges', 'surged', 'rally', 'rallies', 'rallied',
  'beat', 'beats', 'beating', 'growth', 'gains', 'gain',
  'upgrade', 'upgrades', 'upgraded', 'bullish', 'outperform',
  'outperforms', 'profit', 'profits', 'strong', 'boom',
  'soar', 'soars', 'soared', 'jump', 'jumps', 'jumped',
  'positive', 'momentum', 'accelerates', 'record',
];

// W-7: single-word tokens only. "missed estimates" → captured by "missed" alone.
export const NEGATIVE_KEYWORDS = [
  'crash', 'crashes', 'crashed', 'selloff',
  'miss', 'misses', 'missed', 'decline', 'declines', 'declined',
  'downgrade', 'downgrades', 'downgraded', 'bearish', 'underperform',
  'underperforms', 'loss', 'losses', 'weak', 'plunge', 'plunges',
  'plunged', 'slump', 'slumps', 'slumped', 'drops', 'dropped',
  'fear', 'fears', 'concern', 'concerns', 'recession',
  'negative', 'investigation', 'lawsuit', 'fraud', 'scandal',
];

// Thresholds (Claude's discretion per 07-CONTEXT.md; preserved through 09-CONTEXT.md)
const BULLISH_THRESHOLD = 2;
const BEARISH_THRESHOLD = -2;

/**
 * Count total occurrences of each word in wordList inside text. Case-insensitive,
 * whole-word matching via \b boundaries.
 * @param {string} lowerText  (assumed already lowercased)
 * @param {string[]} wordList
 * @returns {number}
 */
function countMatches(lowerText, wordList) {
  let count = 0;
  for (const kw of wordList) {
    const pattern = new RegExp(`\\b${kw.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}\\b`, 'gi');
    const matches = lowerText.match(pattern);
    if (matches) count += matches.length;
  }
  return count;
}

/**
 * Score a text using v2.0 keywords + Loughran-McDonald financial lexicon.
 * @param {string} text
 * @returns {{ netScore: number, kwScore: number, lmScore: number, lexiconSource: string[], lmCategories: { positive:number, negative:number, uncertainty:number, litigious:number, modalStrong:number, modalWeak:number } }}
 */
export function scoreSentiment(text) {
  const empty = {
    netScore: 0, kwScore: 0, lmScore: 0,
    lexiconSource: [],
    lmCategories: { positive: 0, negative: 0, uncertainty: 0, litigious: 0, modalStrong: 0, modalWeak: 0 },
  };
  if (typeof text !== 'string' || text.length === 0) return empty;

  const lower = text.toLowerCase();

  // v2.0 keyword side
  const kwPos = countMatches(lower, POSITIVE_KEYWORDS);
  const kwNeg = countMatches(lower, NEGATIVE_KEYWORDS);
  const kwScore = kwPos - kwNeg;

  // LM side
  const lmPos = countMatches(lower, LM.positive);
  const lmNeg = countMatches(lower, LM.negative);
  const lmLit = countMatches(lower, LM.litigious);
  const lmUnc = countMatches(lower, LM.uncertainty);
  const lmModalS = countMatches(lower, LM.modalStrong);
  const lmModalW = countMatches(lower, LM.modalWeak);
  // Direction: positive → +, negative/litigious → -. uncertainty/modal tracked only.
  const lmScore = lmPos - lmNeg - lmLit;

  const netScore = kwScore + lmScore * LM_WEIGHT;

  const lexiconSource = [];
  if (kwPos + kwNeg > 0) lexiconSource.push('keyword');
  if (lmPos + lmNeg + lmLit + lmUnc + lmModalS + lmModalW > 0) lexiconSource.push('loughran-mcdonald');

  return {
    netScore,
    kwScore,
    lmScore,
    lexiconSource,
    lmCategories: { positive: lmPos, negative: lmNeg, uncertainty: lmUnc, litigious: lmLit, modalStrong: lmModalS, modalWeak: lmModalW },
  };
}

/**
 * Map a net sentiment score to {signal, rationale}.
 * @param {number} score
 * @returns {{ signal: 'bullish'|'neutral'|'bearish', rationale: string }}
 */
export function classifySignal(score) {
  if (score >= BULLISH_THRESHOLD) {
    return {
      signal: 'bullish',
      rationale: `Recent news coverage contains predominantly positive keywords (net score: +${score}).`,
    };
  }
  if (score <= BEARISH_THRESHOLD) {
    return {
      signal: 'bearish',
      rationale: `Recent news coverage contains predominantly negative keywords (net score: ${score}).`,
    };
  }
  return {
    signal: 'neutral',
    rationale: `Recent news coverage shows balanced or minimal directional keywords (net score: ${score}).`,
  };
}

/**
 * Compute aggregate score across articles: sum of per-article (title+snippet) netScores.
 * Also accumulates lexiconSource (union across articles) and lmCategories (sum across articles).
 * Returns { score, perArticleScores, lexiconSource, lmCategories }.
 */
function aggregateScore(articles) {
  const perArticleFull = articles.map(a => scoreSentiment(`${a.title} ${a.snippet}`));
  const perArticleScores = perArticleFull.map(r => r.netScore);
  const score = perArticleScores.reduce((sum, s) => sum + s, 0);
  const sourceSet = new Set();
  const catSum = { positive: 0, negative: 0, uncertainty: 0, litigious: 0, modalStrong: 0, modalWeak: 0 };
  for (const r of perArticleFull) {
    for (const s of r.lexiconSource) sourceSet.add(s);
    for (const k of Object.keys(catSum)) catSum[k] += r.lmCategories[k];
  }
  return { score, perArticleScores, lexiconSource: Array.from(sourceSet), lmCategories: catSum };
}

/**
 * Confidence is a function of article count × normalized score magnitude,
 * clamped to [0, 1]. Zero articles → 0 confidence.
 */
function computeConfidence(articles, score) {
  if (articles.length === 0) return 0;
  const magnitude = Math.abs(score);
  const maxExpected = Math.max(5, articles.length * 2);
  return Math.min(1, (magnitude / maxExpected) * (Math.min(articles.length, 10) / 10));
}

function pickTopArticles(articles, perArticleScores, n = 5) {
  const indexed = articles.map((a, i) => ({ article: a, score: perArticleScores[i], abs: Math.abs(perArticleScores[i]) }));
  indexed.sort((a, b) => b.abs - a.abs);
  return indexed.slice(0, n).map(item => ({
    ...item.article,
    sentimentScore: item.score,
  }));
}

/**
 * Build a per-ticker signal envelope.
 * Always returns a well-formed envelope; never throws.
 */
export async function getSignalForTicker(ticker, options = {}) {
  const news = await getNewsForTicker(ticker, options);

  if (!news.available) {
    return {
      ticker,
      signal: 'unavailable',
      confidence: 0,
      rationale: `News data unavailable (${news.reason}).`,
      articles: [],
      reason: news.reason,
      disclaimer: DISCLAIMER,
      fetchedAt: news.fetchedAt,
      stale: news.stale ?? false,
      lexiconSource: [],
      lmCategories: { positive: 0, negative: 0, uncertainty: 0, litigious: 0, modalStrong: 0, modalWeak: 0 },
    };
  }

  const { score, perArticleScores, lexiconSource, lmCategories } = aggregateScore(news.articles);
  const { signal, rationale } = classifySignal(score);
  const confidence = computeConfidence(news.articles, score);
  const topArticles = pickTopArticles(news.articles, perArticleScores, 5);

  return {
    ticker,
    signal,
    confidence: Math.round(confidence * 100) / 100,
    rationale,
    articles: topArticles,
    disclaimer: DISCLAIMER,
    fetchedAt: news.fetchedAt,
    stale: news.stale ?? false,
    netScore: score,
    articleCount: news.articles.length,
    lexiconSource,
    lmCategories,
  };
}

/**
 * Build signals for every TRACKED_SYMBOLS entry. Sequential to respect budget.
 */
export async function getSignalsForAllTickers(options = {}) {
  const results = [];
  for (const ticker of TRACKED_SYMBOLS) {
    results.push(await getSignalForTicker(ticker, options));
  }
  return results;
}
