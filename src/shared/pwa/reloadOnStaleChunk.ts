import {
  VITE_PRELOAD_FLAG,
  handlePreloadError,
  isStaleChunkError,
} from './vitePreloadErrorRecovery';

export { isStaleChunkError };

/** 배포 직후 예전 해시 청크 404 — 통합 preload 복구 경로로 위임 */
export function reloadOnceForStaleAssets(error?: unknown): void {
  handlePreloadError(error ?? new Error('stale_chunk_reload'));
}

export function clearStaleChunkReloadFlag(): void {
  try {
    sessionStorage.removeItem(VITE_PRELOAD_FLAG);
  } catch {
    /* ignore */
  }
}
