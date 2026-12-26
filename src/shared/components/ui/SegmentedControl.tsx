interface SegmentOption<T extends string> {
  value: T;
  label: string;
  testId?: string;
}

interface SegmentedControlProps<T extends string> {
  value: T;
  options: SegmentOption<T>[];
  onChange: (value: any) => void;
  /** Tailwind 활성 색 (예: bg-slate-900) */
  activeClassName?: string;
  variant?: 'dark' | 'light';
  size?: 'sm' | 'md';
  className?: string;
  /** 모바일에서 전체 너비 */
  fullWidth?: boolean;
  'aria-label'?: string;
}

export function SegmentedControl<T extends string>({
  value,
  options,
  onChange,
  activeClassName,
  variant = 'dark',
  size = 'md',
  className = '',
  fullWidth = false,
  'aria-label': ariaLabel,
}: SegmentedControlProps<T>) {
  const resolvedActiveClass =
    activeClassName ??
    (variant === 'light'
      ? 'bg-white text-slate-900 shadow-xs font-bold'
      : 'bg-slate-900 text-white shadow-2xs font-semibold');

  const sizeClass =
    size === 'sm'
      ? 'px-2.5 py-1.5 text-xs min-h-[36px] rounded-md'
      : 'px-3 sm:px-4 py-2 text-xs sm:text-sm min-h-[44px] rounded-lg';

  return (
    <div
      role="tablist"
      aria-label={ariaLabel}
      className={`${
        fullWidth ? 'flex w-full overflow-x-auto no-scrollbar' : 'inline-flex'
      } rounded-xl border border-slate-200/80 p-1 bg-slate-100/90 ${className}`}
    >
      {options.map((opt) => {
        const active = value === opt.value;
        return (
          <button
            key={opt.value}
            type="button"
            role="tab"
            aria-selected={active}
            id={`segment-${opt.value}`}
            data-testid={opt.testId}
            onClick={() => onChange(opt.value)}
            className={`${sizeClass} whitespace-nowrap transition-colors duration-150 cursor-pointer ${
              fullWidth ? 'flex-1 text-center' : 'shrink-0'
            } ${active ? resolvedActiveClass : 'text-slate-600 hover:text-slate-900 font-medium hover:bg-slate-200/50'}`}
          >
            {opt.label}
          </button>
        );
      })}
    </div>
  );
}
