import { test, describe } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, statSync } from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const LM_PATH = path.join(__dirname, '..', 'src', 'data', 'loughran-mcdonald-lexicon.json');

const CATEGORIES = ['positive', 'negative', 'uncertainty', 'litigious', 'modalStrong', 'modalWeak'];

describe('Loughran-McDonald lexicon — shape + invariants (LM-03)', () => {
  test('file exists and parses as JSON', () => {
    const raw = readFileSync(LM_PATH, 'utf-8');
    const parsed = JSON.parse(raw);
    assert.ok(parsed);
  });

  test('has `version` and all six category keys', () => {
    const lex = JSON.parse(readFileSync(LM_PATH, 'utf-8'));
    assert.equal(typeof lex.version, 'string');
    for (const cat of CATEGORIES) {
      assert.ok(Array.isArray(lex[cat]), `category ${cat} is an array`);
      assert.ok(lex[cat].length > 0, `category ${cat} is non-empty`);
    }
  });

  test('file size <= 2MB', () => {
    const bytes = statSync(LM_PATH).size;
    assert.ok(bytes <= 2 * 1024 * 1024, `lexicon file is ${bytes} bytes, must be <= 2MB`);
  });

  test('all entries are lowercase (invariant)', () => {
    const lex = JSON.parse(readFileSync(LM_PATH, 'utf-8'));
    for (const cat of CATEGORIES) {
      for (const word of lex[cat]) {
        assert.equal(word, word.toLowerCase(), `${cat} entry "${word}" not lowercase`);
      }
    }
  });

  test('all entries are single-token (W-7 invariant, Pitfall 4)', () => {
    const lex = JSON.parse(readFileSync(LM_PATH, 'utf-8'));
    for (const cat of CATEGORIES) {
      for (const word of lex[cat]) {
        assert.ok(!/\s/.test(word), `${cat} entry "${word}" is not single-token`);
      }
    }
  });

  test('no duplicates within any category', () => {
    const lex = JSON.parse(readFileSync(LM_PATH, 'utf-8'));
    for (const cat of CATEGORIES) {
      assert.equal(new Set(lex[cat]).size, lex[cat].length, `${cat} has duplicates`);
    }
  });

  test('known examples — positive contains financial positive terms', () => {
    const lex = JSON.parse(readFileSync(LM_PATH, 'utf-8'));
    const hasBeat = lex.positive.includes('beat');
    const hasRobust = lex.positive.includes('robust');
    const hasProfit = lex.positive.includes('profit') || lex.positive.includes('profits') || lex.positive.includes('profitable');
    assert.ok(hasBeat || hasRobust || hasProfit, 'positive must contain at least one of beat/robust/profit');
  });

  test('known examples — litigious contains legal terms', () => {
    const lex = JSON.parse(readFileSync(LM_PATH, 'utf-8'));
    const hasLawsuit = lex.litigious.includes('lawsuit') || lex.litigious.includes('lawsuits');
    const hasLitigate = lex.litigious.includes('litigate') || lex.litigious.includes('litigation') || lex.litigious.includes('litigious');
    assert.ok(hasLawsuit || hasLitigate, 'litigious must contain lawsuit/litigate term');
  });

  test('known examples — uncertainty contains hedging terms', () => {
    const lex = JSON.parse(readFileSync(LM_PATH, 'utf-8'));
    const hasUncertain = lex.uncertainty.includes('uncertain') || lex.uncertainty.includes('uncertainty');
    assert.ok(hasUncertain, 'uncertainty must contain `uncertain` or `uncertainty`');
  });
});
