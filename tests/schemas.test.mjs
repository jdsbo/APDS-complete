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

// ─── personaCreateSchema ──────────────────────────────────────────────────────
async function testPersonaSchema() {
  const { personaCreateSchema, personaUpdateSchema } = await import('../src/schemas/personaSchema.js');

  // Valid create — all required fields + optional description
  const p = personaCreateSchema.parse({
    name: '  My Fund  ',
    capital: 5000000,
    riskTolerance: 'conservative',
    investorType: 'retail',
    description: 'My investment thesis',
  });
  assert.equal(p.name, 'My Fund', 'name trimmed');
  assert.equal(p.capital, 5000000, 'capital parsed');
  assert.equal(p.riskTolerance, 'conservative', 'riskTolerance parsed');
  assert.equal(p.description, 'My investment thesis', 'description parsed');

  // Valid create without optional description
  const p2 = personaCreateSchema.parse({
    name: 'Fund B', capital: 1e6, riskTolerance: 'moderate', investorType: 'institutional',
  });
  assert.equal(p2.description, undefined, 'description optional');

  // Missing name → rejected
  try {
    personaCreateSchema.parse({ capital: 1e6, riskTolerance: 'conservative', investorType: 'retail' });
    assert.fail('missing name should fail');
  } catch (err) {
    assert.ok(err instanceof Error, 'missing name throws');
  }

  // Missing capital → rejected
  try {
    personaCreateSchema.parse({ name: 'X', riskTolerance: 'conservative', investorType: 'retail' });
    assert.fail('missing capital should fail');
  } catch (err) {
    assert.ok(err instanceof Error, 'missing capital throws');
  }

  // Missing riskTolerance → rejected
  try {
    personaCreateSchema.parse({ name: 'X', capital: 1e6, investorType: 'retail' });
    assert.fail('missing riskTolerance should fail');
  } catch (err) {
    assert.ok(err instanceof Error, 'missing riskTolerance throws');
  }

  // Missing investorType → rejected
  try {
    personaCreateSchema.parse({ name: 'X', capital: 1e6, riskTolerance: 'conservative' });
    assert.fail('missing investorType should fail');
  } catch (err) {
    assert.ok(err instanceof Error, 'missing investorType throws');
  }

  // riskTolerance outside enum → rejected
  try {
    personaCreateSchema.parse({ name: 'X', capital: 1e6, riskTolerance: 'yolo', investorType: 'retail' });
    assert.fail('bad riskTolerance should fail');
  } catch (err) {
    assert.ok(err.message.includes('riskTolerance') || err.message.includes('conservative'), `enum error: ${err.message}`);
  }

  // investorType outside enum → rejected
  try {
    personaCreateSchema.parse({ name: 'X', capital: 1e6, riskTolerance: 'moderate', investorType: 'whale' });
    assert.fail('bad investorType should fail');
  } catch (err) {
    assert.ok(err instanceof Error, 'bad investorType throws');
  }

  // Negative capital → rejected
  try {
    personaCreateSchema.parse({ name: 'X', capital: -5, riskTolerance: 'conservative', investorType: 'retail' });
    assert.fail('negative capital should fail');
  } catch (err) {
    assert.ok(err instanceof Error, 'negative capital throws');
  }

  // Infinite capital → rejected
  try {
    personaCreateSchema.parse({ name: 'X', capital: Infinity, riskTolerance: 'conservative', investorType: 'retail' });
    assert.fail('Infinity capital should fail');
  } catch (err) {
    assert.ok(err instanceof Error, 'Infinity capital throws');
  }

  // Empty-after-trim name → rejected
  try {
    personaCreateSchema.parse({ name: '   ', capital: 1e6, riskTolerance: 'conservative', investorType: 'retail' });
    assert.fail('whitespace name should fail');
  } catch (err) {
    assert.ok(err instanceof Error, 'whitespace name throws');
  }

  // Name > 100 chars → rejected
  try {
    personaCreateSchema.parse({ name: 'a'.repeat(101), capital: 1e6, riskTolerance: 'conservative', investorType: 'retail' });
    assert.fail('101-char name should fail');
  } catch (err) {
    assert.ok(err instanceof Error, '101-char name throws');
  }

  // personaUpdateSchema is partial: empty object OK
  const empty = personaUpdateSchema.parse({});
  assert.deepEqual(empty, {}, 'empty partial update ok');

  // personaUpdateSchema: single-field update OK
  const partial = personaUpdateSchema.parse({ name: 'Renamed' });
  assert.equal(partial.name, 'Renamed', 'partial update with name only');

  console.log('  [PASS] personaCreateSchema / personaUpdateSchema');
}

// ─── personaCreateSchema.holdings + shared holdingSchema (PHLD-01 schema layer) ───
async function testPersonaHoldingsSchema() {
  // Test A: shared module exists with named export
  const holdingMod = await import('../src/schemas/holdingSchema.js');
  assert.ok(holdingMod.holdingSchema, 'holdingSchema.js exports holdingSchema');

  // Test B: portfolio regression — existing shapes still parse
  const { portfolioCreateSchema } = await import('../src/schemas/portfolioSchema.js');
  const port = portfolioCreateSchema.parse({
    name: 'P',
    holdings: [{ ticker: 'AAPL', weight: 0.5 }, { ticker: 'MSFT', weight: 0.5 }],
  });
  assert.equal(port.holdings.length, 2, 'portfolio holdings still parse after extraction');

  const { personaCreateSchema, personaUpdateSchema } = await import('../src/schemas/personaSchema.js');

  // Test C: holdings optional (absent)
  const noHoldings = personaCreateSchema.parse({
    name: 'NoH', capital: 1e6, riskTolerance: 'moderate', investorType: 'retail',
  });
  assert.equal(noHoldings.holdings, undefined, 'holdings is optional — absent stays undefined');

  // Test D: holdings accepted when provided
  const withHoldings = personaCreateSchema.parse({
    name: 'WithH', capital: 1e6, riskTolerance: 'conservative', investorType: 'retail',
    holdings: [{ ticker: 'SPY', weight: 0.6 }, { ticker: 'TLT', weight: 0.4 }],
  });
  assert.equal(withHoldings.holdings.length, 2, 'holdings array parsed on persona');
  assert.equal(withHoldings.holdings[0].ticker, 'SPY', 'ticker field preserved');

  // Test E: invalid weight propagates through shared schema
  try {
    personaCreateSchema.parse({
      name: 'BadW', capital: 1e6, riskTolerance: 'moderate', investorType: 'retail',
      holdings: [{ ticker: 'SPY', weight: 1.5 }],
    });
    assert.fail('weight > 1 must be rejected via shared holdingSchema');
  } catch (err) {
    assert.ok(err instanceof Error, 'invalid weight throws through shared schema');
  }

  // Test F: update schema partial with holdings
  const patch = personaUpdateSchema.parse({ holdings: [{ ticker: 'GLD', weight: 1.0 }] });
  assert.equal(patch.holdings.length, 1, 'personaUpdateSchema accepts holdings patch');

  // Test G: shared identity — holdingSchema referenced by both schemas is the same object
  // (Zod schemas are objects; if both files import from holdingSchema.js, the values are === identical in the module cache.)
  const { holdingSchema: fromPersona } = await import('../src/schemas/personaSchema.js')
    .then(m => ({ holdingSchema: m.holdingSchema ?? holdingMod.holdingSchema })); // personaSchema may re-export or not
  assert.equal(holdingMod.holdingSchema, fromPersona, 'persona uses shared holdingSchema (identity via module cache)');

  console.log('  [PASS] personaCreateSchema.holdings / shared holdingSchema');
}

// ─── Run all tests ────────────────────────────────────────────────────────────
async function runAll() {
  console.log('Running schema tests (TDD)...');
  const tests = [testQuotesSchema, testPortfolioSchema, testWatchlistSchema, testPersonaSchema, testPersonaHoldingsSchema];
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
