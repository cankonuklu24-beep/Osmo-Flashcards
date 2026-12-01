import { useEffect, useId, useRef, useState } from 'react';
import { Check, ChevronDown } from 'lucide-react';

export interface HudDropdownOption<T extends string> {
  value: T;
  label: string;
  subtitle?: string;
}

interface HudDropdownProps<T extends string> {
  ariaLabel: string;
  triggerPrefix?: string;
  value: T;
  options: HudDropdownOption<T>[];
  onSelect: (value: T) => void;
  minMenuWidthClass?: string;
}

export function HudDropdown<T extends string>({
  ariaLabel,
  triggerPrefix,
  value,
  options,
  onSelect,
  minMenuWidthClass = 'min-w-[160px]',
}: HudDropdownProps<T>) {
  const [open, setOpen] = useState(false);
  const [focusedIndex, setFocusedIndex] = useState<number>(() =>
    Math.max(0, options.findIndex((o) => o.value === value)),
  );

  const containerRef = useRef<HTMLDivElement>(null);
  const triggerRef = useRef<HTMLButtonElement>(null);
  const optionRefs = useRef<Array<HTMLButtonElement | null>>([]);
  const menuId = useId();

  const selectedOption = options.find((o) => o.value === value) ?? options[0];

  // Close on outside click
  useEffect(() => {
    if (!open) return;
    const onPointerDown = (e: PointerEvent) => {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    };
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        setOpen(false);
        triggerRef.current?.focus();
      }
    };
    document.addEventListener('pointerdown', onPointerDown);
    document.addEventListener('keydown', onKeyDown);
    return () => {
      document.removeEventListener('pointerdown', onPointerDown);
      document.removeEventListener('keydown', onKeyDown);
    };
  }, [open]);

  // Focus the active option when opened
  useEffect(() => {
    if (!open) return;
    const idx = Math.max(0, options.findIndex((o) => o.value === value));
    setFocusedIndex(idx);
    requestAnimationFrame(() => {
      optionRefs.current[idx]?.focus();
    });
  }, [open, options, value]);

  const handleSelect = (optValue: T) => {
    onSelect(optValue);
    setOpen(false);
    triggerRef.current?.focus();
  };

  const handleTriggerKeyDown = (e: React.KeyboardEvent<HTMLButtonElement>) => {
    if (e.key === 'ArrowDown' || e.key === 'ArrowUp' || e.key === 'Enter' || e.key === ' ') {
      e.preventDefault();
      setOpen((prev) => !prev);
    }
  };

  const handleOptionKeyDown = (e: React.KeyboardEvent<HTMLButtonElement>, idx: number) => {
    if (e.key === 'ArrowDown') {
      e.preventDefault();
      const next = (idx + 1) % options.length;
      setFocusedIndex(next);
      optionRefs.current[next]?.focus();
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      const prev = (idx - 1 + options.length) % options.length;
      setFocusedIndex(prev);
      optionRefs.current[prev]?.focus();
    } else if (e.key === 'Home') {
      e.preventDefault();
      setFocusedIndex(0);
      optionRefs.current[0]?.focus();
    } else if (e.key === 'End') {
      e.preventDefault();
      const last = options.length - 1;
      setFocusedIndex(last);
      optionRefs.current[last]?.focus();
    } else if (e.key === 'Tab') {
      setOpen(false);
    } else if (e.key === 'Enter' || e.key === ' ') {
      e.preventDefault();
      handleSelect(options[idx].value);
    }
  };

  return (
    <div ref={containerRef} className="relative inline-block" data-hud-dropdown="true">
      <button
        ref={triggerRef}
        type="button"
        aria-label={ariaLabel}
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-controls={menuId}
        onClick={() => setOpen((prev) => !prev)}
        onKeyDown={handleTriggerKeyDown}
        className={`va-btn-secondary va-radius-sm inline-flex items-center gap-2 px-3 py-1.5 text-xs font-semibold whitespace-nowrap shrink-0 cursor-pointer transition-all duration-150 focus-visible:outline-2 focus-visible:outline-[var(--va-accent)] ${
          open ? 'va-selected-ring' : ''
        }`}
      >
        {triggerPrefix && (
          <span className="text-[11px] font-medium text-slate-500 dark:text-slate-400">
            {triggerPrefix}:
          </span>
        )}
        <span className="font-semibold text-slate-900 dark:text-slate-100">
          {selectedOption?.label ?? value}
        </span>
        <ChevronDown
          className={`h-3.5 w-3.5 text-slate-500 transition-transform duration-150 dark:text-slate-400 ${
            open ? 'rotate-180' : ''
          }`}
          aria-hidden="true"
        />
      </button>

      <div
        id={menuId}
        role="listbox"
        aria-label={ariaLabel}
        aria-hidden={!open}
        className={`va-modal absolute left-0 top-full z-40 mt-1.5 max-h-72 max-w-[calc(100vw-2rem)] overflow-y-auto p-1.5 shadow-xl origin-top-left transition-all duration-150 ${minMenuWidthClass} ${
          open
            ? 'pointer-events-auto scale-100 opacity-100 translate-y-0'
            : 'pointer-events-none scale-95 opacity-0 -translate-y-1 invisible'
        }`}
      >
        {options.map((opt, idx) => {
          const isSelected = opt.value === value;
          return (
            <button
              key={opt.value}
              ref={(el) => {
                optionRefs.current[idx] = el;
              }}
              type="button"
              role="option"
              aria-selected={isSelected}
              tabIndex={open && focusedIndex === idx ? 0 : -1}
              onClick={() => handleSelect(opt.value)}
              onKeyDown={(e) => handleOptionKeyDown(e, idx)}
              className={`va-radius-xs flex w-full items-center justify-between gap-3 px-2.5 py-2 text-left text-xs font-semibold transition-colors cursor-pointer focus-visible:outline-2 focus-visible:outline-[var(--va-accent)] ${
                isSelected
                  ? 'va-btn-primary shadow-sm'
                  : 'text-slate-700 hover:bg-slate-900/5 hover:text-slate-950 dark:text-slate-200 dark:hover:bg-white/10 dark:hover:text-white'
              }`}
            >
              <div className="min-w-0">
                <div className="truncate">{opt.label}</div>
                {opt.subtitle && (
                  <div
                    className={`truncate text-[11px] font-normal ${
                      isSelected ? 'opacity-85' : 'text-slate-500 dark:text-slate-400'
                    }`}
                  >
                    {opt.subtitle}
                  </div>
                )}
              </div>
              {isSelected && <Check className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />}
            </button>
          );
        })}
      </div>
    </div>
  );
}
