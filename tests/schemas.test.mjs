// ─── Schema Unit Tests ────────────────────────────────────────────────────────
// TDD RED phase: tests written before implementation.
// Validates all Zod schemas for quotes, portfolio, and watchlist endpoints.

import assert from 'node:assert/strict';

// ─── quotesQuerySchema ────────────────────────────────────────────────────────
async function testQuotesSchema() {
  const { quotesQuerySchema } = await import('../src/schemas/quotesSchema.js');

  // Optional: no symbols field allowed
  const noSymbols = quotesQuerySchema.parse({});
  assert.equal(noSymbols.symbols, undefined, 'symbols is optional');

  // Transforms comma-separated string → array
  const result = quotesQuerySchema.parse({ symbols: 'aapl, msft, goog' });
  assert.deepEqual(result.symbols, ['AAPL', 'MSFT', 'GOOG'], 'symbols uppercased and trimmed');

  // Exactly 50 symbols must pass
  const fifty = Array.from({ length: 50 }, (_, i) => 'A' + String(i).padStart(2, '0')).join(',');
  const ok50 = quotesQuerySchema.parse({ symbols: fifty });
  assert.equal(ok50.symbols.length, 50, '50 symbols parse ok');

  // 51 symbols must fail with correct message
  try {
    quotesQuerySchema.parse({ symbols: fifty + ',ZZZ' });
    assert.fail('Expected ZodError for 51 symbols');
  } catch (err) {
    assert.ok(err.message.includes('Maximum 50 symbols per request'), `51 symbols error message: ${err.message}`);
  }

  // Invalid ticker format must fail
  try {
    quotesQuerySchema.parse({ symbols: 'AAPL,invalid ticker!' });
    assert.fail('Expected ZodError for invalid ticker');
  } catch (err) {
    assert.ok(err instanceof Error, 'Invalid ticker throws');
  }

  // Filters empty strings
  const filtered = quotesQuerySchema.parse({ symbols: 'AAPL,,MSFT,' });
  assert.deepEqual(filtered.symbols, ['AAPL', 'MSFT'], 'empty strings filtered');

  console.log('  [PASS] quotesQuerySchema');
}

// ─── portfolioCreateSchema ────────────────────────────────────────────────────
async function testPortfolioSchema() {
  const { portfolioCreateSchema, portfolioUpdateSchema } = await import('../src/schemas/portfolioSchema.js');

  // Valid create
  const p = portfolioCreateSchema.parse({
    name: '  My Portfolio  ',
    holdings: [{ ticker: 'AAPL', weight: 0.5 }, { ticker: 'MSFT', weight: 0.5 }],
  });
  assert.equal(p.name, 'My Portfolio', 'name trimmed');
  assert.equal(p.holdings.length, 2, 'holdings parsed');

  // name required
  try {
    portfolioCreateSchema.parse({ holdings: [{ ticker: 'AAPL', weight: 0.5 }] });
    assert.fail('name should be required');
  } catch (err) {
    assert.ok(err.message.includes('Name is required') || err.message.includes('Required'), `name required error: ${err.message}`);
  }

  // Empty name rejected
  try {
    portfolioCreateSchema.parse({ name: '', holdings: [{ ticker: 'AAPL', weight: 0.5 }] });
    assert.fail('empty name should fail');
  } catch (err) {
    assert.ok(err instanceof Error, 'empty name throws');
  }

  // Holdings required and non-empty
  try {
    portfolioCreateSchema.parse({ name: 'P', holdings: [] });
    assert.fail('empty holdings should fail');
  } catch (err) {
    assert.ok(err.message.includes('Holdings must not be empty') || err.message.includes('too_small'), `holdings non-empty error: ${err.message}`);
  }

  // Weight must be 0-1
  try {
    portfolioCreateSchema.parse({ name: 'P', holdings: [{ ticker: 'AAPL', weight: 1.5 }] });
    assert.fail('weight > 1 should fail');
  } catch (err) {
    assert.ok(err instanceof Error, 'invalid weight throws');
  }

  // portfolioUpdateSchema is partial
  const partial = portfolioUpdateSchema.parse({ name: 'Updated' });
  assert.equal(partial.name, 'Updated', 'partial update with name only');

  const emptyUpdate = portfolioUpdateSchema.parse({});
  assert.deepEqual(emptyUpdate, {}, 'empty partial update ok');

  // Optional fields: drawdownBeta, hedgeEfficiency
  const withOptionals = portfolioCreateSchema.parse({
    name: 'P',
    holdings: [{ ticker: 'AAPL', weight: 0.5, drawdownBeta: 1.2, hedgeEfficiency: 0.8 }],
  });
  assert.equal(withOptionals.holdings[0].drawdownBeta, 1.2, 'drawdownBeta optional');
  assert.equal(withOptionals.holdings[0].hedgeEfficiency, 0.8, 'hedgeEfficiency optional');

  console.log('  [PASS] portfolioCreateSchema / portfolioUpdateSchema');
}

// ─── watchlistCreateSchema ────────────────────────────────────────────────────
async function testWatchlistSchema() {
  const { watchlistCreateSchema, watchlistUpdateSchema } = await import('../src/schemas/watchlistSchema.js');

  // Valid create
  const w = watchlistCreateSchema.parse({ name: '  Tech  ', symbols: ['aapl', 'msft'] });
  assert.equal(w.name, 'Tech', 'name trimmed');
  assert.deepEqual(w.symbols, ['AAPL', 'MSFT'], 'symbols uppercased');

  // name required
  try {
    watchlistCreateSchema.parse({ symbols: ['AAPL'] });
    assert.fail('name required');
  } catch (err) {
    assert.ok(err instanceof Error, 'name required throws');
  }

  // symbols non-empty
  try {
    watchlistCreateSchema.parse({ name: 'W', symbols: [] });
    assert.fail('empty symbols should fail');
  } catch (err) {
    assert.ok(err.message.includes('Symbols must not be empty') || err.message.includes('too_small'), `symbols non-empty error: ${err.message}`);
  }

  // Invalid symbol format
  try {
    watchlistCreateSchema.parse({ name: 'W', symbols: ['AAPL', 'invalid ticker!'] });
    assert.fail('invalid symbol should fail');
  } catch (err) {
    assert.ok(err instanceof Error, 'invalid symbol throws');
  }

  // watchlistUpdateSchema is partial
  const partial = watchlistUpdateSchema.parse({ name: 'Updated' });
  assert.equal(partial.name, 'Updated', 'partial watchlist update');

  const emptyUpdate = watchlistUpdateSchema.parse({});
  assert.deepEqual(emptyUpdate, {}, 'empty watchlist partial update ok');

  console.log('  [PASS] watchlistCreateSchema / watchlistUpdateSchema');
}

// ─── Run all tests ────────────────────────────────────────────────────────────
async function runAll() {
  console.log('Running schema tests (TDD)...');
  const tests = [testQuotesSchema, testPortfolioSchema, testWatchlistSchema];
  let passed = 0;
  let failed = 0;

  for (const test of tests) {
    try {
      await test();
      passed++;
    } catch (err) {
      console.error(`  [FAIL] ${test.name}: ${err.message}`);
      failed++;
    }
  }

  console.log(`\nResults: ${passed} passed, ${failed} failed`);
  if (failed > 0) process.exit(1);
}

runAll();
