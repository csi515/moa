/**
 * 테넌트 격리 임시 수업 이동 React Query 훅.
 * - 초기 렌더 시 localStorage 캐시를 즉시 반환하여 깜빡임을 줄이고,
 * - 온라인 환경에서는 DB(core.schedule_temporary_moves)를 단일 진실 공급원으로 동기화한다.
 */
import { useMemo } from 'react';
import { useQuery } from '@tanstack/react-query';
import { createTenantQueryKey } from '@/core/query/tenantQueryKeys';
import {
  loadTemporaryMoves,
  type TemporaryMoveRecord,
} from '../domain/temporaryMoveHelpers';
import {
  canUseTemporaryMovesDb,
  fetchTemporaryMoves,
  TEMPORARY_MOVES_QUERY_DOMAIN,
} from '../infrastructure/temporaryMovesService';

export function useTemporaryMoves(
  organizationId: string | null | undefined,
  options?: { dateIso?: string; version?: number }
) {
  const enabledDb = canUseTemporaryMovesDb(organizationId);
  const queryKey = useMemo(
    () =>
      createTenantQueryKey(
        organizationId,
        TEMPORARY_MOVES_QUERY_DOMAIN,
        'all',
        options?.version ?? 0
      ),
    [organizationId, options?.version]
  );

  const query = useQuery<TemporaryMoveRecord[]>({
    queryKey,
    enabled: true,
    staleTime: 15_000,
    refetchOnWindowFocus: enabledDb,
    queryFn: () => fetchTemporaryMoves(organizationId),
    initialData: () => loadTemporaryMoves(),
    initialDataUpdatedAt: 0,
  });

  const allMoves = query.data ?? [];

  const filteredMoves = useMemo(() => {
    if (!options?.dateIso) return allMoves;
    const target = options.dateIso;
    return allMoves.filter((m) => (m.targetDate ? m.targetDate === target : m.weekStartDate === target));
  }, [allMoves, options?.dateIso]);

  return {
    moves: filteredMoves,
    allMoves,
    isLoading: query.isLoading,
    isError: query.isError,
    error: query.error,
    refetch: query.refetch,
  };
}
