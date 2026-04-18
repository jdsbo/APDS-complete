import { test, describe } from 'node:test';
import assert from 'node:assert/strict';
import * as rl from '../src/middleware/rateLimiter.js';

describe('rateLimiter exports', () => {
  test('exports all four limiters as middleware functions', () => {
    assert.equal(typeof rl.apiLimiter, 'function');
    assert.equal(typeof rl.quotesLimiter, 'function');
    assert.equal(typeof rl.newsLimiter, 'function');
    assert.equal(typeof rl.forecastLimiter, 'function');
  });
});
