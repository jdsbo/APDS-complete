// Unit tests for errorHandler and notFoundHandler middleware
// Run: node src/middleware/errorHandler.test.mjs

import assert from 'node:assert/strict';

// ─── Test infrastructure ─────────────────────────────────────────────────────

function mockRes() {
  const res = {
    statusCode: null,
    body: null,
    status(code) { this.statusCode = code; return this; },
    json(b) { this.body = b; return this; },
  };
  return res;
}

let passed = 0;
let failed = 0;

function test(name, fn) {
  try {
    fn();
    console.log(`  PASS: ${name}`);
    passed++;
  } catch (err) {
    console.error(`  FAIL: ${name} — ${err.message}`);
    failed++;
  }
}

// ─── errorHandler tests ───────────────────────────────────────────────────────

console.log('\nerrorHandler:');

test('must have exactly 4 parameters', async () => {
  const { errorHandler } = await import('./errorHandler.js');
  assert.equal(errorHandler.length, 4, `expected 4 params, got ${errorHandler.length}`);
});

test('operational error: exposes err.message and err.code', async () => {
  const { errorHandler } = await import('./errorHandler.js');
  const res = mockRes();
  const opErr = Object.assign(new Error('not found'), { statusCode: 404, code: 'NOT_FOUND', isOperational: true });
  errorHandler(opErr, {}, res, () => {});
  assert.equal(res.statusCode, 404);
  assert.equal(res.body.message, 'not found');
  assert.equal(res.body.code, 'NOT_FOUND');
  assert.equal(res.body.status, 404);
});

test('non-operational error in production: hides internals', async () => {
  const { errorHandler } = await import('./errorHandler.js');
  const savedEnv = process.env.NODE_ENV;
  process.env.NODE_ENV = 'production';
  const res = mockRes();
  const internalErr = new Error('db connection string: postgres://secret');
  errorHandler(internalErr, {}, res, () => {});
  assert.equal(res.body.message, 'Internal server error');
  assert.equal(res.body.code, 'INTERNAL_ERROR');
  assert.equal(res.body.status, 500);
  assert.equal(res.body.stack, undefined, 'stack must not be in production response');
  process.env.NODE_ENV = savedEnv;
});

test('non-operational error in development: includes stack', async () => {
  const { errorHandler } = await import('./errorHandler.js');
  const savedEnv = process.env.NODE_ENV;
  process.env.NODE_ENV = 'development';
  const res = mockRes();
  const err = new Error('some internal error');
  errorHandler(err, {}, res, () => {});
  assert.ok(res.body.stack, 'stack should be present in development');
  process.env.NODE_ENV = savedEnv;
});

test('response shape: { status, message, code }', async () => {
  const { errorHandler } = await import('./errorHandler.js');
  const res = mockRes();
  const err = Object.assign(new Error('validation failed'), { statusCode: 400, code: 'VALIDATION_ERROR', isOperational: true });
  errorHandler(err, {}, res, () => {});
  assert.ok('status' in res.body, 'body must have status field');
  assert.ok('message' in res.body, 'body must have message field');
  assert.ok('code' in res.body, 'body must have code field');
});

// ─── notFoundHandler tests ────────────────────────────────────────────────────

console.log('\nnotFoundHandler:');

test('returns 404 with NOT_FOUND code', async () => {
  const { notFoundHandler } = await import('./notFoundHandler.js');
  const res = mockRes();
  notFoundHandler({ method: 'GET', path: '/api/missing' }, res);
  assert.equal(res.statusCode, 404);
  assert.equal(res.body.code, 'NOT_FOUND');
  assert.equal(res.body.status, 404);
});

test('includes method and path in message', async () => {
  const { notFoundHandler } = await import('./notFoundHandler.js');
  const res = mockRes();
  notFoundHandler({ method: 'GET', path: '/api/missing' }, res);
  assert.ok(res.body.message.includes('GET'), 'message must include HTTP method');
  assert.ok(res.body.message.includes('/api/missing'), 'message must include path');
});

test('response shape: { status, message, code }', async () => {
  const { notFoundHandler } = await import('./notFoundHandler.js');
  const res = mockRes();
  notFoundHandler({ method: 'DELETE', path: '/api/nonexistent' }, res);
  assert.ok('status' in res.body);
  assert.ok('message' in res.body);
  assert.ok('code' in res.body);
});

// ─── Summary ──────────────────────────────────────────────────────────────────

console.log(`\n${passed + failed} tests: ${passed} passed, ${failed} failed\n`);
if (failed > 0) process.exit(1);
