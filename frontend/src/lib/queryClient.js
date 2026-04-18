import { QueryClient } from '@tanstack/react-query';

/*
 * Frozen TanStack Query client config for plans 08-02 + 08-03.
 *
 * Defaults:
 *   - staleTime 60s (matches backend quote cache TTL)
 *   - retry 1 (apiClient already does 429 backoff; one extra retry catches transient network)
 *   - refetchOnWindowFocus false (avoids unexpected market data refetches when user returns)
 */

export const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      staleTime: 60_000,
      retry: 1,
      refetchOnWindowFocus: false,
    },
    mutations: { retry: 0 },
  },
});
