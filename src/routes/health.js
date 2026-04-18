import { Router } from 'express';
import { access, constants as fsConstants } from 'fs/promises';
import { getCacheMetadata } from '../services/marketData.js';
import { DATA_DIR } from './helpers.js';

const router = Router();

// ─── Health Component Checks ─────────────────────────────────────────────────

function checkMarketData() {
  const { isLive, cacheAge, dataSource } = getCacheMetadata();
  let status;
  if (isLive) {
    status = 'ok';
  } else if (dataSource !== 'none') {
    status = 'degraded';
  } else {
    status = 'error';
  }
  return { status, isLive, cacheAge, dataSource };
}

async function checkFileStorage() {
  try {
    await access(DATA_DIR, fsConstants.R_OK | fsConstants.W_OK);
    return { status: 'ok' };
  } catch {
    return { status: 'error', error: 'Data directory not accessible' };
  }
}

async function checkUpstreamApi() {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 2000);
  timer.unref();
  const start = Date.now();
  try {
    const res = await fetch('https://finance.yahoo.com', { method: 'HEAD', signal: controller.signal });
    clearTimeout(timer);
    if (res.ok) {
      return { status: 'ok', latencyMs: Date.now() - start };
    }
    return { status: 'degraded', latencyMs: Date.now() - start };
  } catch {
    clearTimeout(timer);
    return { status: 'degraded', reachable: false };
  }
}

// ─── Health ──────────────────────────────────────────────────────────────────

router.get('/health', async (_req, res) => {
  const results = await Promise.allSettled([
    checkMarketData(),
    checkFileStorage(),
    checkUpstreamApi(),
  ]);

  const [marketData, fileStorage, upstreamApi] = results.map(r =>
    r.status === 'fulfilled' ? r.value : { status: 'error', error: r.reason?.message ?? 'Check failed' }
  );

  const allOk = [marketData, fileStorage, upstreamApi].every(c => c.status === 'ok');

  res
    .status(allOk ? 200 : 503)
    .json({
      ok: allOk,
      status: allOk ? 'ok' : 'degraded',
      components: { marketData, fileStorage, upstreamApi },
    });
});

export default router;
