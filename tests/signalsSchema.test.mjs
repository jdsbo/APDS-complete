import { test, describe } from 'node:test';
import assert from 'node:assert/strict';
import { tickerParamSchema } from '../src/schemas/signalsSchema.js';

describe('signalsSchema', () => {
  test('accepts SPY', () => {
    assert.equal(tickerParamSchema.parse({ ticker: 'SPY' }).ticker, 'SPY');
  });
  test('accepts ^VIX', () => {
    assert.equal(tickerParamSchema.parse({ ticker: '^VIX' }).ticker, '^VIX');
  });
  test('accepts BRK.B', () => {
    assert.equal(tickerParamSchema.parse({ ticker: 'BRK.B' }).ticker, 'BRK.B');
  });
  test('normalizes lowercase', () => {
    assert.equal(tickerParamSchema.parse({ ticker: 'spy' }).ticker, 'SPY');
  });
  test('rejects spaces', () => {
    assert.throws(() => tickerParamSchema.parse({ ticker: 'sp y' }));
  });
  test('rejects empty', () => {
    assert.throws(() => tickerParamSchema.parse({ ticker: '' }));
  });
});
