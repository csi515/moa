import React, {
  Children,
  Fragment,
  forwardRef,
  isValidElement,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
  type SelectHTMLAttributes,
} from 'react';
import { Check, ChevronDown } from 'lucide-react';

export interface SelectOption {
  value: string;
  label: string;
  disabled?: boolean;
}

export interface SelectProps extends SelectHTMLAttributes<HTMLSelectElement> {
  options?: readonly SelectOption[];
  hasError?: boolean;
  selectSize?: 'sm' | 'md' | 'lg';
  placeholder?: string;
}

const SIZE_CLASSES = {
  sm: 'min-h-[36px] h-9 text-xs px-3',
  md: 'min-h-[44px] h-11 text-sm px-3.5',
  lg: 'min-h-[48px] h-12 text-sm sm:text-base px-4',
};

function extractText(node: ReactNode): string {
  if (node == null || typeof node === 'boolean') return '';
  if (typeof node === 'string' || typeof node === 'number') return String(node);
  if (Array.isArray(node)) return node.map(extractText).join('');
  if (isValidElement<{ children?: ReactNode }>(node)) {
    return extractText(node.props.children);
  }
  return '';
}

function parseOptionsFromChildren(children: ReactNode): SelectOption[] {
  const result: SelectOption[] = [];
  const visit = (node: ReactNode) => {
    Children.forEach(node, (child) => {
      if (!isValidElement(child)) return;
      if (child.type === Fragment) {
        visit((child.props as { children?: ReactNode }).children);
        return;
      }
      if (child.type === 'option') {
        const props = child.props as {
          value?: string | number;
          disabled?: boolean;
          children?: ReactNode;
        };
        const label = extractText(props.children);
        const value = props.value !== undefined ? String(props.value) : label;
        result.push({
          value,
          label,
          disabled: props.disabled,
        });
      }
    });
  };
  visit(children);
  return result;
}

export const Select = forwardRef<HTMLSelectElement, SelectProps>(
  (
    {
      options,
      hasError = false,
      selectSize = 'md',
      placeholder,
      className = '',
      children,
      disabled = false,
      value,
      defaultValue,
      onChange,
      name,
      id,
      'aria-label': ariaLabel,
    },
    ref
  ) => {
    const [isOpen, setIsOpen] = useState(false);
    const [internalValue, setInternalValue] = useState<string>(() =>
      defaultValue !== undefined ? String(defaultValue) : ''
    );
    const containerRef = useRef<HTMLDivElement>(null);

    const parsedOptions = useMemo(() => {
      const base = options ? [...options] : parseOptionsFromChildren(children);
      if (placeholder && !base.some((o) => o.value === '')) {
        return [{ value: '', label: placeholder, disabled: true }, ...base];
      }
      return base;
    }, [options, children, placeholder]);

    const isControlled = value !== undefined;
    const currentValue = isControlled ? String(value ?? '') : internalValue;
    const selectedOption = parsedOptions.find((opt) => opt.value === currentValue);
    const displayLabel = selectedOption?.label ?? placeholder ?? parsedOptions[0]?.label ?? '';
    const isPlaceholder = !selectedOption || (placeholder !== undefined && currentValue === '');

    useEffect(() => {
      if (!isOpen) return;
      const handleOutside = (e: MouseEvent) => {
        if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
          setIsOpen(false);
        }
      };
      const handleKeyDown = (e: KeyboardEvent) => {
        if (e.key === 'Escape') {
          setIsOpen(false);
        }
      };
      document.addEventListener('mousedown', handleOutside);
      document.addEventListener('keydown', handleKeyDown);
      return () => {
        document.removeEventListener('mousedown', handleOutside);
        document.removeEventListener('keydown', handleKeyDown);
      };
    }, [isOpen]);

    const handleSelect = (opt: SelectOption) => {
      if (opt.disabled) return;
      if (!isControlled) {
        setInternalValue(opt.value);
      }
      if (onChange) {
        const syntheticEvent = {
          target: { value: opt.value, name: name ?? '' },
          currentTarget: { value: opt.value, name: name ?? '' },
        } as unknown as React.ChangeEvent<HTMLSelectElement>;
        onChange(syntheticEvent);
      }
      setIsOpen(false);
    };

    return (
      <div ref={containerRef} className="relative w-full">
        {/* Hidden native select only for optional form ref compatibility */}
        {ref && (
          <select
            ref={ref}
            tabIndex={-1}
            aria-hidden="true"
            name={name}
            value={currentValue}
            onChange={() => {}}
            className="sr-only"
          >
            {parsedOptions.map((opt) => (
              <option key={opt.value} value={opt.value} disabled={opt.disabled}>
                {opt.label}
              </option>
            ))}
          </select>
        )}
        <button
          id={id}
          type="button"
          disabled={disabled}
          aria-label={ariaLabel}
          aria-haspopup="listbox"
          aria-expanded={isOpen}
          onClick={() => {
            if (!disabled) setIsOpen((prev) => !prev);
          }}
          className={`w-full flex items-center justify-between gap-2 bg-slate-50 border rounded-xl font-medium transition-all focus:bg-white focus:outline-none focus:ring-2 disabled:opacity-50 disabled:bg-slate-100 disabled:pointer-events-none cursor-pointer text-left leading-none ${
            hasError
              ? 'border-rose-300 bg-rose-50/20 focus:ring-rose-500 focus:border-rose-400'
              : isOpen
                ? 'bg-white border-slate-900 ring-2 ring-slate-900/15'
                : 'border-slate-200 hover:border-slate-300 focus:ring-slate-900 focus:border-transparent'
          } ${SIZE_CLASSES[selectSize]} ${className}`}
        >
          <span className={`truncate ${isPlaceholder ? 'text-slate-400' : 'text-slate-900'}`}>
            {displayLabel}
          </span>
          <ChevronDown
            className={`w-4 h-4 text-slate-400 shrink-0 transition-transform duration-150 ${
              isOpen ? 'rotate-180 text-slate-700' : ''
            }`}
          />
        </button>

        {isOpen && (
          <div
            role="listbox"
            aria-label={ariaLabel}
            className="absolute left-0 top-full mt-1.5 w-full min-w-[140px] z-50 rounded-xl border border-slate-200/90 bg-white shadow-lg shadow-slate-900/10 py-1 max-h-60 overflow-y-auto"
          >
            {parsedOptions.map((opt) => {
              const isSelected = opt.value === currentValue;
              return (
                <button
                  key={`${opt.value}-${opt.label}`}
                  type="button"
                  role="option"
                  aria-selected={isSelected}
                  disabled={opt.disabled}
                  onClick={() => handleSelect(opt)}
                  className={`w-full flex items-center justify-between gap-2 px-3 py-2 text-left text-xs sm:text-sm transition-colors ${
                    opt.disabled
                      ? 'text-slate-300 cursor-not-allowed'
                      : isSelected
                        ? 'bg-slate-900/5 text-slate-950 font-semibold cursor-pointer'
                        : 'text-slate-700 hover:bg-slate-50 hover:text-slate-950 cursor-pointer'
                  }`}
                >
                  <span className="truncate">{opt.label}</span>
                  {isSelected && <Check className="w-3.5 h-3.5 text-slate-900 shrink-0" />}
                </button>
              );
            })}
          </div>
        )}
      </div>
    );
  }
);

Select.displayName = 'Select';
