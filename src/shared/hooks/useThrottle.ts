import { useCallback, useEffect, useRef, useState } from 'react';

export interface ThrottledFn<Args extends unknown[]> {
  (...args: Args): void;
  cancel: () => void;
}

/**
 * 지정된 간격(intervalMs)마다 최대 1회만 실행되도록 함수를 제한하는 순수 스로틀 생성기.
 * - 선행(leading) 즉시 실행 + 간격 내 마지막 호출을 보장하는 후행(trailing) 실행을 지원합니다.
 */
export function createThrottle<Args extends unknown[]>(
  fn: (...args: Args) => void,
  intervalMs: number = 150
): ThrottledFn<Args> {
  let lastExecutedAt = 0;
  let timer: ReturnType<typeof setTimeout> | null = null;
  let pendingArgs: Args | null = null;

  const throttled = ((...args: Args) => {
    const now = Date.now();
    const elapsed = now - lastExecutedAt;
    const remaining = intervalMs - elapsed;

    if (remaining <= 0 || elapsed < 0) {
      if (timer) {
        clearTimeout(timer);
        timer = null;
      }
      pendingArgs = null;
      lastExecutedAt = now;
      fn(...args);
      return;
    }

    pendingArgs = args;
    if (!timer) {
      timer = setTimeout(() => {
        timer = null;
        lastExecutedAt = Date.now();
        const nextArgs = pendingArgs;
        pendingArgs = null;
        if (nextArgs) {
          fn(...nextArgs);
        }
      }, remaining);
    }
  }) as ThrottledFn<Args>;

  throttled.cancel = () => {
    if (timer) {
      clearTimeout(timer);
      timer = null;
    }
    pendingArgs = null;
  };

  return throttled;
}

/**
 * requestAnimationFrame 프레임당 최대 1회만 실행되도록 합쳐 주는 스로틀 생성기.
 * 연속 포인터/드래그/스크롤 좌표 갱신에 사용합니다.
 */
export function rafThrottle<Args extends unknown[]>(
  fn: (...args: Args) => void
): ThrottledFn<Args> {
  let rafId: number | null = null;
  let latestArgs: Args | null = null;

  const throttled = ((...args: Args) => {
    latestArgs = args;
    if (rafId !== null) return;

    if (typeof requestAnimationFrame === 'function') {
      rafId = requestAnimationFrame(() => {
        rafId = null;
        const nextArgs = latestArgs;
        latestArgs = null;
        if (nextArgs) {
          fn(...nextArgs);
        }
      });
    } else {
      rafId = 1;
      Promise.resolve().then(() => {
        rafId = null;
        const nextArgs = latestArgs;
        latestArgs = null;
        if (nextArgs) {
          fn(...nextArgs);
        }
      });
    }
  }) as ThrottledFn<Args>;

  throttled.cancel = () => {
    if (rafId !== null && typeof cancelAnimationFrame === 'function') {
      cancelAnimationFrame(rafId);
    }
    rafId = null;
    latestArgs = null;
  };

  return throttled;
}

/**
 * useThrottle
 * 빠르게 변경되는 값을 intervalMs 간격으로 제한해 반환합니다.
 */
export function useThrottle<T>(value: T, intervalMs: number = 150): T {
  const [throttledValue, setThrottledValue] = useState<T>(value);
  const lastUpdatedRef = useRef<number>(Date.now());
  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    const now = Date.now();
    const elapsed = now - lastUpdatedRef.current;

    if (elapsed >= intervalMs) {
      if (timerRef.current) {
        clearTimeout(timerRef.current);
        timerRef.current = null;
      }
      lastUpdatedRef.current = now;
      setThrottledValue(value);
      return;
    }

    if (timerRef.current) {
      clearTimeout(timerRef.current);
    }
    timerRef.current = setTimeout(() => {
      lastUpdatedRef.current = Date.now();
      timerRef.current = null;
      setThrottledValue(value);
    }, intervalMs - elapsed);

    return () => {
      if (timerRef.current) {
        clearTimeout(timerRef.current);
        timerRef.current = null;
      }
    };
  }, [value, intervalMs]);

  return throttledValue;
}

/**
 * useThrottleCallback
 * 스크롤·리사이즈·연속 클릭 등 고빈도 콜백을 intervalMs 당 1회로 제한합니다.
 */
export function useThrottleCallback<Args extends unknown[]>(
  callback: (...args: Args) => void,
  intervalMs: number = 150
): (...args: Args) => void {
  const callbackRef = useRef(callback);
  callbackRef.current = callback;

  const runnerRef = useRef<ThrottledFn<Args> | null>(null);

  useEffect(() => {
    runnerRef.current = createThrottle<Args>(
      (...args: Args) => callbackRef.current(...args),
      intervalMs
    );
    return () => {
      runnerRef.current?.cancel();
      runnerRef.current = null;
    };
  }, [intervalMs]);

  return useCallback((...args: Args) => {
    runnerRef.current?.(...args);
  }, []);
}
