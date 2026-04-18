// ─── Signal Service ──────────────────────────────────────────────────────────
// Composites newsService articles into per-ticker {signal, confidence, rationale}.
// Keyword-based sentiment scoring (SIG-03) — no ML dep. Finance-tuned word lists.
// Every returned envelope includes `disclaimer` for P-NW-7 / SIG-05 preparation.
//
// W-7 revision: Keyword lists are single-word tokens ONLY. Multi-word phrases like
// "beat estimates" or "strong buy" were removed because `\b` word boundaries cannot
// match them. Multi-word intent is captured indirectly via single-word tokens (e.g.,
// "beat" alone scores +1, which is the intent of "beat estimates").

import { getNewsForTicker } from './newsService.js';
import { TRACKED_SYMBOLS } from '../config/constants.js';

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

// Thresholds (Claude's discretion per 07-CONTEXT.md)
const BULLISH_THRESHOLD = 2;
const BEARISH_THRESHOLD = -2;

/**
 * Count keyword occurrences in text. Case-insensitive, whole-word matching.
 * @param {string} text
 * @returns {number} net score (positives - negatives)
 */
export function scoreSentiment(text) {
  if (typeof text !== 'string' || text.length === 0) return 0;
  const lower = text.toLowerCase();
  let positive = 0;
  let negative = 0;
  for (const kw of POSITIVE_KEYWORDS) {
    // escape special regex chars in keyword, then wrap in word boundaries
    const pattern = new RegExp(`\\b${kw.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}\\b`, 'gi');
    const matches = lower.match(pattern);
    if (matches) positive += matches.length;
  }
  for (const kw of NEGATIVE_KEYWORDS) {
    const pattern = new RegExp(`\\b${kw.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}\\b`, 'gi');
    const matches = lower.match(pattern);
    if (matches) negative += matches.length;
  }
  return positive - negative;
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
 * Compute aggregate score across articles: sum of per-article (title+snippet) scores.
 * Returns { score, perArticleScores }
 */
function aggregateScore(articles) {
  const perArticleScores = articles.map(a => scoreSentiment(`${a.title} ${a.snippet}`));
  const score = perArticleScores.reduce((sum, s) => sum + s, 0);
  return { score, perArticleScores };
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
    };
  }

  const { score, perArticleScores } = aggregateScore(news.articles);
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
