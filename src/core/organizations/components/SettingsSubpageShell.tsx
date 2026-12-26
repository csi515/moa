import type { FC, ReactNode } from 'react';
import { ArrowLeft } from 'lucide-react';
import { useWorkUi as useApp } from '@/shared/navigation/useWorkUi';

export type SettingsReturnSegment = 'workplace' | 'billing' | 'lessons' | 'policies' | 'data';

const RETURN_SEGMENT_KEY = 'moa_settings_return_segment';
let pendingReturnSegment: SettingsReturnSegment | null = null;

/** 하위 설정 도구에서 설정 허브로 복귀할 때 열릴 세그먼트를 예약합니다. */
export function requestSettingsSegment(segment: SettingsReturnSegment): void {
  pendingReturnSegment = segment;
  try {
    if (typeof window !== 'undefined' && window.sessionStorage) {
      window.sessionStorage.setItem(RETURN_SEGMENT_KEY, segment);
    }
  } catch {
    // sessionStorage 제한 환경 무시
  }
}

/** 예약된 설정 허브 복귀 세그먼트를 1회 소비합니다. */
export function consumeRequestedSettingsSegment(): SettingsReturnSegment | null {
  const fromMemory = pendingReturnSegment;
  pendingReturnSegment = null;
  try {
    if (typeof window !== 'undefined' && window.sessionStorage) {
      const fromStorage = window.sessionStorage.getItem(RETURN_SEGMENT_KEY) as SettingsReturnSegment | null;
      window.sessionStorage.removeItem(RETURN_SEGMENT_KEY);
      return fromMemory ?? fromStorage;
    }
  } catch {
    // sessionStorage 제한 환경 무시
  }
  return fromMemory;
}

export interface SettingsSubpageShellProps {
  /** 현재 하위 화면 이름 (브레드크럼 표시용) */
  title: string;
  /** 복귀할 설정 허브 세그먼트 (기본: lessons) */
  segment?: SettingsReturnSegment;
  /** 뒤로가기 버튼 문구 */
  backLabel?: string;
  children: ReactNode;
}

/**
 * 사이드바에 직접 노출되지 않은 설정 하위 도구 화면 상단에
 * 1클릭 '설정으로 돌아가기' 브레드크럼 바를 제공하는 경량 래퍼
 */
export const SettingsSubpageShell: FC<SettingsSubpageShellProps> = ({
  title,
  segment = 'lessons',
  backLabel = '설정 · 수업·운영 도구',
  children,
}) => {
  const { setActiveTab } = useApp();

  const handleBack = () => {
    requestSettingsSegment(segment);
    setActiveTab('settings');
  };

  return (
    <div className="space-y-2">
      <div className="max-w-7xl mx-auto w-full px-3 sm:px-5 pt-2">
        <div className="inline-flex items-center gap-2 text-xs text-slate-500">
          <button
            type="button"
            onClick={handleBack}
            className="inline-flex items-center gap-1.5 min-h-[44px] px-2.5 -ml-2.5 rounded-lg font-semibold text-slate-700 hover:text-slate-900 hover:bg-slate-100/80 transition-colors cursor-pointer"
          >
            <ArrowLeft className="w-3.5 h-3.5" aria-hidden />
            <span>{backLabel}</span>
          </button>
          <span className="text-slate-300" aria-hidden>/</span>
          <span className="font-semibold text-slate-800">{title}</span>
        </div>
      </div>
      {children}
    </div>
  );
};

export default SettingsSubpageShell;
