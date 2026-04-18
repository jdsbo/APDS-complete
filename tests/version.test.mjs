import { test, describe, before, after } from 'node:test';
import assert from 'node:assert/strict';
import express from 'express';
import http from 'node:http';
import versionRouter from '../src/routes/version.js';

// Minimal harness — mount the version router on a tiny express app
// and exercise it via real HTTP requests on an ephemeral port.
let server;
let baseUrl;

before(async () => {
  const app = express();
  app.use('/api', versionRouter);
  await new Promise(resolve => {
    server = app.listen(0, '127.0.0.1', () => {
      const { port } = server.address();
      baseUrl = `http://127.0.0.1:${port}`;
      resolve();
    });
  });
});

after(async () => {
  await new Promise(resolve => server.close(resolve));
});

function getJson(path) {
  return new Promise((resolve, reject) => {
    http.get(`${baseUrl}${path}`, res => {
      let data = '';
      res.on('data', chunk => { data += chunk; });
      res.on('end', () => {
        try {
          resolve({ status: res.statusCode, body: JSON.parse(data) });
        } catch (err) {
          reject(err);
        }
      });
    }).on('error', reject);
  });
}

describe('GET /api/version', () => {
  test('returns 200 JSON with both buildHash and startedAt', async () => {
    const res = await getJson('/api/version');
    assert.equal(res.status, 200);
    assert.ok('buildHash' in res.body, 'buildHash key present');
    assert.ok('startedAt' in res.body, 'startedAt key present');
  });

  test('startedAt parses as a valid ISO date string', async () => {
    const { body } = await getJson('/api/version');
    const parsed = Date.parse(body.startedAt);
    assert.ok(!Number.isNaN(parsed), 'startedAt is parseable by Date.parse');
  });

  test('buildHash is a non-empty string', async () => {
    const { body } = await getJson('/api/version');
    assert.equal(typeof body.buildHash, 'string');
    assert.ok(body.buildHash.length > 0, 'buildHash is non-empty');
  });

  test('two sequential calls return identical startedAt (stable across requests)', async () => {
    const a = await getJson('/api/version');
    const b = await getJson('/api/version');
    assert.equal(a.body.startedAt, b.body.startedAt);
  });

  test('two sequential calls return identical buildHash (stable across requests)', async () => {
    const a = await getJson('/api/version');
    const b = await getJson('/api/version');
    assert.equal(a.body.buildHash, b.body.buildHash);
  });
});
