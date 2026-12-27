import React, { useState, useEffect, useRef } from 'react';
import { Search, X } from 'lucide-react';

export interface SearchFieldProps {
  value: string;
  onChange: (value: string) => void;
  placeholder?: string;
  className?: string;
  /** 디바운스 적용 지연 시간 (밀리초 단위, 지정하지 않으면 즉시 동기 반영) */
  debounceMs?: number;
  /** 검색어 삭제 시 추가 콜백 */
  onClear?: () => void;
  'aria-label'?: string;
}

export const SearchField: React.FC<SearchFieldProps> = ({
  value,
  onChange,
  placeholder = '검색...',
  className = '',
  debounceMs,
  onClear,
  'aria-label': ariaLabel,
}) => {
  // 디바운스 모드 지원을 위한 내부 인풋 상태 및 최신 콜백 참조
  const [internalValue, setInternalValue] = useState(value);
  const lastSyncedValueRef = useRef(value);
  const onChangeRef = useRef(onChange);
  onChangeRef.current = onChange;

  // 외부 value 동기화 (동일 값 에코 방지)
  useEffect(() => {
    if (value !== lastSyncedValueRef.current) {
      lastSyncedValueRef.current = value;
      setInternalValue(value);
    }
  }, [value]);

  // 디바운스 타이머 처리
  useEffect(() => {
    if (debounceMs === undefined || debounceMs <= 0) {
      return;
    }
    if (internalValue === lastSyncedValueRef.current) {
      return;
    }

    const timer = setTimeout(() => {
      lastSyncedValueRef.current = internalValue;
      onChangeRef.current(internalValue);
    }, debounceMs);

    return () => {
      clearTimeout(timer);
    };
  }, [internalValue, debounceMs]);

  const handleChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const next = e.target.value;
    setInternalValue(next);
    if (!debounceMs || debounceMs <= 0) {
      lastSyncedValueRef.current = next;
      onChange(next);
    }
  };

  const handleClear = () => {
    lastSyncedValueRef.current = '';
    setInternalValue('');
    onChange('');
    onClear?.();
  };

  const hasValue = Boolean(internalValue && internalValue.length > 0);

  return (
    <div className={`relative flex items-center ${className}`}>
      <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
      <input
        type="search"
        placeholder={placeholder}
        value={internalValue}
        onChange={handleChange}
        aria-label={ariaLabel || placeholder}
        className={`w-full pl-9 ${
          hasValue ? 'pr-10' : 'pr-3'
        } py-2 min-h-[44px] text-xs sm:text-sm bg-slate-50 border border-slate-200 hover:border-slate-300 rounded-xl placeholder:text-slate-400 text-slate-900 focus:bg-white focus:outline-none focus:ring-2 focus:ring-slate-900/15 focus:border-slate-900 transition-[background-color,border-color,box-shadow] duration-150 [&::-webkit-search-cancel-button]:appearance-none ${
          hasValue ? '' : ''
        }`}
      />
      {hasValue && (
        <button
          type="button"
          onClick={handleClear}
          aria-label="검색어 지우기"
          className="absolute right-1 top-1/2 -translate-y-1/2 min-h-[36px] min-w-[36px] flex items-center justify-center text-slate-400 hover:text-slate-600 hover:bg-slate-200/60 rounded-lg transition-colors cursor-pointer"
        >
          <X className="w-3.5 h-3.5" />
        </button>
      )}
    </div>
  );
};
