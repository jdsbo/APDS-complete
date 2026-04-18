/*
 * apiFetch — fetch wrapper with timeout (10s default) + 429 exponential backoff (1s/2s/4s).
 * Throws ApiError on non-2xx (after exhausting retries) or timeout/network failure.
 *
 * Frozen contract for plans 08-02 (wizard) and 08-03 (dashboard).
 */

const DEFAULT_TIMEOUT_MS = 10_000;
const RETRY_DELAYS_MS = [1000, 2000, 4000];

export class ApiError extends Error {
  constructor(message, status, body) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
    this.body = body;
  }
}

function delay(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

/**
 * Fetch wrapper with timeout + 429 exponential backoff.
 * @param {string} path - URL or path (relative to same origin)
 * @param {object} [opts] - fetch init + { timeout?: number }
 * @returns {Promise<any>} parsed JSON response body
 * @throws {ApiError} on non-2xx (post-retry), timeout, or network failure
 */
export async function apiFetch(path, { timeout = DEFAULT_TIMEOUT_MS, ...init } = {}) {
  for (let attempt = 0; attempt <= RETRY_DELAYS_MS.length; attempt++) {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), timeout);
    try {
      const res = await fetch(path, { ...init, signal: controller.signal });
      const text = await res.text();
      const body = text ? JSON.parse(text) : null;

      if (res.status === 429 && attempt < RETRY_DELAYS_MS.length) {
        clearTimeout(timer);
        await delay(RETRY_DELAYS_MS[attempt]);
        continue;
      }
      if (!res.ok) {
        throw new ApiError(body?.error || res.statusText, res.status, body);
      }
      return body;
    } catch (err) {
      if (err.name === 'AbortError') {
        throw new ApiError(`Request timeout after ${timeout}ms`, 0, null);
      }
      if (err instanceof ApiError) throw err;
      // Generic network error: do not retry — most fetch failures are not transient.
      throw new ApiError(err.message || 'Network error', 0, null);
    } finally {
      clearTimeout(timer);
    }
  }
  throw new ApiError('Retries exhausted', 429, null);
}
