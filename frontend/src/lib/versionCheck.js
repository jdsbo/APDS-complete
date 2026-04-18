import { useEffect, useState } from 'react';
import { apiFetch } from './apiClient.js';

/*
 * useVersionCheck — polls /api/version every 5 minutes and detects a mismatch
 * against the bundled __APP_VERSION__ define from vite.config.js.
 *
 * VersionBanner renders a refresh prompt when mismatch becomes true (P-FE-5).
 */

const BUNDLED_VERSION =
  typeof __APP_VERSION__ !== 'undefined' ? __APP_VERSION__ : 'dev';
const POLL_INTERVAL_MS = 5 * 60_000;

export function useVersionCheck() {
  const [state, setState] = useState({
    current: BUNDLED_VERSION,
    latest: BUNDLED_VERSION,
    mismatch: false,
  });

  useEffect(() => {
    let cancelled = false;
    async function check() {
      try {
        const { buildHash } = await apiFetch('/api/version');
        if (cancelled) return;
        setState((prev) => ({
          current: prev.current,
          latest: buildHash,
          // Only flag mismatch if we actually have a real bundled version
          // (not the dev-mode placeholder) AND the hash differs.
          mismatch: prev.current !== 'dev' && prev.current !== buildHash,
        }));
      } catch {
        // Silent fail — server may be restarting or offline.
      }
    }
    check();
    const id = setInterval(check, POLL_INTERVAL_MS);
    return () => {
      cancelled = true;
      clearInterval(id);
    };
  }, []);

  return state;
}
