import { useQuery } from '@tanstack/react-query';
import { apiFetch } from '../apiClient.js';

/*
 * TanStack Query hooks — one per backend endpoint.
 *
 * Naming convention: use{Endpoint}.
 * staleTime aligned with backend cache TTLs:
 *   - quotes / defense-report:   60s  (matches market-data CACHE_TTL_MS)
 *   - personas:                  10m  (rarely change; cache aggressively)
 *   - forecast:                  24h  (uses backend historical cache)
 *   - signals / signal detail:   30m  (matches NEWS_CACHE_TTL_MS)
 *   - health / version:         30s/60s (light polling defaults)
 *
 * Hooks accept an optional id argument; passing null/undefined sets `enabled:false`
 * so the query never fires for an empty selection (avoids spurious 404s).
 */

export function useHealth() {
  return useQuery({
    queryKey: ['health'],
    queryFn: () => apiFetch('/api/health'),
    staleTime: 30_000,
  });
}

export function useVersion() {
  return useQuery({
    queryKey: ['version'],
    queryFn: () => apiFetch('/api/version'),
    staleTime: 60_000,
  });
}

export function usePersonas() {
  return useQuery({
    queryKey: ['personas'],
    queryFn: () => apiFetch('/api/personas'),
    staleTime: 10 * 60_000,
  });
}

export function useDefenseReport(personaId) {
  return useQuery({
    queryKey: ['defense-report', personaId],
    queryFn: () => apiFetch(`/api/defense-report?persona=${encodeURIComponent(personaId)}`),
    staleTime: 60_000,
    enabled: Boolean(personaId),
  });
}

export function useForecast(personaId, horizon = '5y') {
  return useQuery({
    queryKey: ['forecast', personaId, horizon],
    queryFn: () =>
      apiFetch(`/api/forecast/persona/${encodeURIComponent(personaId)}?horizon=${horizon}`),
    staleTime: 24 * 3600_000,
    enabled: Boolean(personaId),
  });
}

export function useSignals() {
  return useQuery({
    queryKey: ['signals'],
    queryFn: () => apiFetch('/api/signals'),
    staleTime: 30 * 60_000,
  });
}

export function useSignalDetail(ticker) {
  return useQuery({
    queryKey: ['signals', ticker],
    queryFn: () => apiFetch(`/api/signals/${encodeURIComponent(ticker)}`),
    staleTime: 30 * 60_000,
    enabled: Boolean(ticker),
  });
}
