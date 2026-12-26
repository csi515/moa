import React, { useState, useEffect, useRef, useCallback } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { WifiOff, RefreshCw, CheckCircle2 } from 'lucide-react';

export const GlobalNetworkStatusBar: React.FC = () => {
  const [isOnline, setIsOnline] = useState<boolean>(() => {
    return typeof navigator !== 'undefined' ? navigator.onLine : true;
  });
  const [showRestored, setShowRestored] = useState<boolean>(false);
  const [retrying, setRetrying] = useState<boolean>(false);
  const restoredTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const clearRestoredTimer = useCallback(() => {
    if (restoredTimerRef.current !== null) {
      clearTimeout(restoredTimerRef.current);
      restoredTimerRef.current = null;
    }
  }, []);

  const triggerRestoredBanner = useCallback(() => {
    clearRestoredTimer();
    setIsOnline(true);
    setShowRestored(true);
    restoredTimerRef.current = setTimeout(() => {
      setShowRestored(false);
      restoredTimerRef.current = null;
    }, 3500);
  }, [clearRestoredTimer]);

  useEffect(() => {
    const handleOnline = () => {
      triggerRestoredBanner();
    };

    const handleOffline = () => {
      clearRestoredTimer();
      setIsOnline(false);
      setShowRestored(false);
    };

    window.addEventListener('online', handleOnline);
    window.addEventListener('offline', handleOffline);

    return () => {
      clearRestoredTimer();
      window.removeEventListener('online', handleOnline);
      window.removeEventListener('offline', handleOffline);
    };
  }, [clearRestoredTimer, triggerRestoredBanner]);

  const handleManualRetry = async () => {
    if (typeof window === 'undefined' || retrying) return;
    setRetrying(true);
    try {
      let reachable = typeof navigator !== 'undefined' ? navigator.onLine : true;
      if (reachable && typeof fetch === 'function') {
        try {
          const res = await fetch(`/manifest.webmanifest?t=${Date.now()}`, {
            method: 'HEAD',
            cache: 'no-store',
          });
          reachable = res.ok;
        } catch {
          reachable = false;
        }
      }
      if (reachable) {
        triggerRestoredBanner();
        window.dispatchEvent(new Event('online'));
        window.dispatchEvent(new CustomEvent('moa:network-retry'));
      }
    } finally {
      setTimeout(() => setRetrying(false), 600);
    }
  };

  const visible = !isOnline || showRestored;

  return (
    <AnimatePresence>
      {visible && !isOnline && (
        <motion.aside
          key="network-offline"
          role="status"
          aria-live="polite"
          aria-label="네트워크 연결 끊김 알림"
          initial={{ opacity: 0, y: -12 }}
          animate={{ opacity: 1, y: 0, transition: { duration: 0.2, ease: [0.22, 1, 0.36, 1] } }}
          exit={{ opacity: 0, y: -10, transition: { duration: 0.15 } }}
          className="w-full bg-rose-600 text-white px-4 py-2 text-xs font-semibold flex items-center justify-between shadow-sm z-50 sticky top-0"
        >
          <div className="flex items-center gap-2">
            <WifiOff className="w-4 h-4 shrink-0 animate-pulse text-rose-200" />
            <span>인터넷 연결이 원활하지 않습니다. 오프라인 모드로 로컬 캐시를 사용 중입니다.</span>
          </div>
          <button
            type="button"
            onClick={handleManualRetry}
            disabled={retrying}
            className="flex items-center gap-1.5 px-3 min-h-[44px] rounded-lg bg-white/20 hover:bg-white/30 disabled:opacity-60 text-white text-xs font-bold transition-colors shrink-0 cursor-pointer"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${retrying ? 'animate-spin' : ''}`} />
            {retrying ? '확인 중...' : '재연결 시도'}
          </button>
        </motion.aside>
      )}

      {visible && isOnline && showRestored && (
        <motion.aside
          key="network-restored"
          role="status"
          aria-live="polite"
          aria-label="네트워크 복구 알림"
          initial={{ opacity: 0, y: -12 }}
          animate={{ opacity: 1, y: 0, transition: { duration: 0.2, ease: [0.22, 1, 0.36, 1] } }}
          exit={{ opacity: 0, y: -10, transition: { duration: 0.15 } }}
          className="w-full bg-emerald-600 text-white px-4 py-2 text-xs font-semibold flex items-center justify-center gap-2 shadow-sm z-50 sticky top-0"
        >
          <CheckCircle2 className="w-4 h-4 shrink-0 text-emerald-200" />
          <span>인터넷 연결이 정상 복구되었습니다. 최신 데이터를 동기화합니다.</span>
        </motion.aside>
      )}
    </AnimatePresence>
  );
};
