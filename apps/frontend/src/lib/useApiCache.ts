"use client";

import { useQuery, UseQueryOptions } from '@tanstack/react-query';

/**
 * API Cache Hook
 * 
 * Provides a standardized way to fetch API data with built-in caching,
 * deduplication, and retry logic.
 */

interface ApiCacheConfig {
    /** Time in ms before data is considered stale (default: 30s) */
    staleTime?: number;
    /** Time in ms before garbage collection (default: 5min) */
    cacheTime?: number;
    /** Number of retry attempts (default: 2) */
    retry?: number;
    /** Whether to refetch on window focus (default: false) */
    refetchOnFocus?: boolean;
    /** Whether to enable the query (default: true) */
    enabled?: boolean;
}

/**
 * Custom hook for API requests with caching and deduplication
 * 
 * @example
 * ```tsx
 * const { data, isLoading, error } = useApiCache(
 *   ['tournaments', id],
 *   () => fetch(`/api/tournaments/${id}`).then(r => r.json()),
 *   { staleTime: 60000 }
 * );
 * ```
 */
export function useApiCache<T>(
    key: (string | number | undefined)[],
    fetcher: () => Promise<T>,
    options?: ApiCacheConfig
) {
    return useQuery({
        queryKey: key,
        queryFn: fetcher,
        staleTime: options?.staleTime ?? 30000,
        gcTime: options?.cacheTime ?? 300000,
        retry: options?.retry ?? 2,
        refetchOnWindowFocus: options?.refetchOnFocus ?? false,
        enabled: options?.enabled ?? true,
    });
}

/**
 * Prefetch data into the cache
 * Use this to warm the cache before navigation
 * 
 * @example
 * ```tsx
 * import { prefetchApiData } from '@/lib/useApiCache';
 * 
 * // In a parent component or on hover
 * prefetchApiData(queryClient, ['tournament', id], () => fetchTournament(id));
 * ```
 */
export async function prefetchApiData<T>(
    queryClient: any,
    key: (string | number | undefined)[],
    fetcher: () => Promise<T>,
    staleTime = 30000
) {
    await queryClient.prefetchQuery({
        queryKey: key,
        queryFn: fetcher,
        staleTime,
    });
}

/**
 * Generate a cache key for tournament-related queries
 */
export const tournamentKeys = {
    all: ['tournaments'] as const,
    lists: () => [...tournamentKeys.all, 'list'] as const,
    list: (filters: Record<string, unknown>) => [...tournamentKeys.lists(), filters] as const,
    details: () => [...tournamentKeys.all, 'detail'] as const,
    detail: (id: string) => [...tournamentKeys.details(), id] as const,
    standings: (id: string) => [...tournamentKeys.detail(id), 'standings'] as const,
    matches: (id: string) => [...tournamentKeys.detail(id), 'matches'] as const,
};

/**
 * Generate a cache key for game-related queries
 */
export const gameKeys = {
    all: ['games'] as const,
    lists: () => [...gameKeys.all, 'list'] as const,
    active: () => [...gameKeys.lists(), 'active'] as const,
    detail: (id: string) => [...gameKeys.all, 'detail', id] as const,
    moves: (id: string) => [...gameKeys.detail(id), 'moves'] as const,
};
