import { useQuery } from '@tanstack/react-query';
import { apiFetch } from '../apiClient.js';

/*
 * Sample TanStack Query hooks for plans 08-02 + 08-03 to extend.
 * Naming convention: useHealth, useDefenseReport, usePortfolios, useForecast,
 * useSignals, useSignalDetail, usePersonas — one hook per backend endpoint.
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
