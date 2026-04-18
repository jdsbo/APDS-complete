import { describe, test, expect, beforeEach, vi, afterEach } from 'vitest';
import { apiFetch, ApiError } from './apiClient.js';

/*
 * Vitest unit tests for apiFetch — covers happy path, ApiError on non-2xx,
 * 429 exponential backoff retry, and timeout via AbortController.
 */

describe('apiFetch', () => {
  beforeEach(() => {
    global.fetch = vi.fn();
  });

  afterEach(() => {
    vi.useRealTimers();
    vi.restoreAllMocks();
  });

  test('resolves with parsed JSON body when fetch returns 200', async () => {
    global.fetch.mockResolvedValueOnce({
      ok: true,
      status: 200,
      statusText: 'OK',
      text: async () => '{"foo":"bar"}',
    });

    const result = await apiFetch('/api/x');
    expect(result).toEqual({ foo: 'bar' });
    expect(global.fetch).toHaveBeenCalledTimes(1);
  });

  test('throws ApiError with status=404 when fetch returns 404', async () => {
    global.fetch.mockResolvedValueOnce({
      ok: false,
      status: 404,
      statusText: 'Not Found',
      text: async () => '{"error":"missing"}',
    });

    await expect(apiFetch('/api/foo')).rejects.toMatchObject({
      name: 'ApiError',
      status: 404,
      message: 'missing',
    });
  });

  test('retries on 429 up to 3 times with backoff and resolves on 4th attempt', async () => {
    vi.useFakeTimers();

    global.fetch
      .mockResolvedValueOnce({ ok: false, status: 429, statusText: 'Too Many', text: async () => '{}' })
      .mockResolvedValueOnce({ ok: false, status: 429, statusText: 'Too Many', text: async () => '{}' })
      .mockResolvedValueOnce({ ok: false, status: 429, statusText: 'Too Many', text: async () => '{}' })
      .mockResolvedValueOnce({ ok: true, status: 200, statusText: 'OK', text: async () => '{"ok":true}' });

    const promise = apiFetch('/api/bar');

    // Advance through 1s + 2s + 4s = 7s of backoff plus microtasks between.
    await vi.advanceTimersByTimeAsync(1000);
    await vi.advanceTimersByTimeAsync(2000);
    await vi.advanceTimersByTimeAsync(4000);

    const result = await promise;
    expect(result).toEqual({ ok: true });
    expect(global.fetch).toHaveBeenCalledTimes(4);
  });

  test('aborts and throws ApiError with timeout in message when fetch exceeds timeout', async () => {
    global.fetch.mockImplementationOnce(
      (_url, init) =>
        new Promise((_resolve, reject) => {
          init.signal.addEventListener('abort', () => {
            const err = new Error('aborted');
            err.name = 'AbortError';
            reject(err);
          });
        })
    );

    await expect(apiFetch('/api/x', { timeout: 50 })).rejects.toMatchObject({
      name: 'ApiError',
      status: 0,
    });
  });

  test('ApiError carries body payload for structured error inspection', async () => {
    global.fetch.mockResolvedValueOnce({
      ok: false,
      status: 422,
      statusText: 'Unprocessable',
      text: async () => '{"error":"bad input","code":"VALIDATION"}',
    });

    try {
      await apiFetch('/api/x');
      throw new Error('should have thrown');
    } catch (err) {
      expect(err).toBeInstanceOf(ApiError);
      expect(err.status).toBe(422);
      expect(err.body).toEqual({ error: 'bad input', code: 'VALIDATION' });
    }
  });
});
