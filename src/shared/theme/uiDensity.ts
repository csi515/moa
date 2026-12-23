import { useSyncExternalStore } from 'react';

export type UiDensity = 'compact' | 'comfortable';

const STORAGE_KEY = 'moa_ui_density';
const DEFAULT_DENSITY: UiDensity = 'compact';
const listeners = new Set<() => void>();

function readStoredDensity(): UiDensity {
  if (typeof window === 'undefined') return DEFAULT_DENSITY;
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    return raw === 'comfortable' ? 'comfortable' : 'compact';
  } catch {
    return DEFAULT_DENSITY;
  }
}

let currentDensity: UiDensity = readStoredDensity();

function applyDensityAttribute(density: UiDensity): void {
  if (typeof document !== 'undefined') {
    document.documentElement.dataset.density = density;
  }
}

export function initUiDensity(): UiDensity {
  currentDensity = readStoredDensity();
  applyDensityAttribute(currentDensity);
  return currentDensity;
}

export function getUiDensity(): UiDensity {
  return currentDensity;
}

export function setUiDensity(next: UiDensity): void {
  if (currentDensity === next) {
    applyDensityAttribute(next);
    return;
  }
  currentDensity = next;
  applyDensityAttribute(next);
  if (typeof window !== 'undefined') {
    try {
      window.localStorage.setItem(STORAGE_KEY, next);
    } catch {
      // ignore storage errors
    }
  }
  listeners.forEach((listener) => listener());
}

function subscribe(listener: () => void): () => void {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

export function useUiDensity(): [UiDensity, (next: UiDensity) => void] {
  const density = useSyncExternalStore(subscribe, getUiDensity, () => DEFAULT_DENSITY);
  return [density, setUiDensity];
}

// 모듈 로드 시 DOM data-density 초기 동기화
initUiDensity();
