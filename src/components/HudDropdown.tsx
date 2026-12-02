import { useCallback, useEffect, useId, useLayoutEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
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

interface MenuPosition {
  top: number;
  left: number;
  minWidth: number;
  maxHeight: number;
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
  const [menuPos, setMenuPos] = useState<MenuPosition | null>(null);

  const containerRef = useRef<HTMLDivElement>(null);
  const triggerRef = useRef<HTMLButtonElement>(null);
  const menuRef = useRef<HTMLDivElement>(null);
  const optionRefs = useRef<Array<HTMLButtonElement | null>>([]);
  const menuId = useId();

  const selectedOption = options.find((o) => o.value === value) ?? options[0];

  const updateMenuPosition = useCallback(() => {
    const trigger = triggerRef.current;
    if (!trigger) return;
    const rect = trigger.getBoundingClientRect();
    const gap = 6;
    const padding = 8;
    const viewportW = window.innerWidth;
    const viewportH = window.innerHeight;
    const menuWidth = menuRef.current?.offsetWidth ?? Math.max(rect.width, 196);

    const clampedLeft = Math.max(
      padding,
      Math.min(rect.left, viewportW - menuWidth - padding),
    );
    const spaceBelow = viewportH - rect.bottom - gap - padding;
    const maxHeight = Math.max(140, Math.min(288, spaceBelow));

    setMenuPos({
      top: rect.bottom + gap,
      left: clampedLeft,
      minWidth: rect.width,
      maxHeight,
    });
  }, []);

  useLayoutEffect(() => {
    if (!open) {
      setMenuPos(null);
      return;
    }
    updateMenuPosition();
    const rafId = requestAnimationFrame(updateMenuPosition);
    window.addEventListener('resize', updateMenuPosition);
    window.addEventListener('scroll', updateMenuPosition, true);
    return () => {
      cancelAnimationFrame(rafId);
      window.removeEventListener('resize', updateMenuPosition);
      window.removeEventListener('scroll', updateMenuPosition, true);
    };
  }, [open, updateMenuPosition]);

  // Close on outside click or Escape
  useEffect(() => {
    if (!open) return;
    const onPointerDown = (e: PointerEvent) => {
      const target = e.target as Node;
      const inTrigger = containerRef.current?.contains(target) ?? false;
      const inMenu = menuRef.current?.contains(target) ?? false;
      if (!inTrigger && !inMenu) {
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
    const rafId = requestAnimationFrame(() => {
      optionRefs.current[idx]?.focus();
    });
    return () => cancelAnimationFrame(rafId);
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

  const portalMenu =
    open && menuPos && typeof document !== 'undefined'
      ? createPortal(
          <div
            ref={menuRef}
            id={menuId}
            role="listbox"
            aria-label={ariaLabel}
            data-hud-dropdown="true"
            style={{
              top: `${menuPos.top}px`,
              left: `${menuPos.left}px`,
              minWidth: `${menuPos.minWidth}px`,
              maxHeight: `${menuPos.maxHeight}px`,
            }}
            className={`va-modal fixed z-50 max-w-[calc(100vw-1rem)] overflow-y-auto p-1.5 shadow-xl origin-top-left ${minMenuWidthClass}`}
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
                  tabIndex={focusedIndex === idx ? 0 : -1}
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
          </div>,
          document.body,
        )
      : null;

  return (
    <div ref={containerRef} className="relative inline-block" data-hud-dropdown="true">
      <button
        ref={triggerRef}
        type="button"
        aria-label={ariaLabel}
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-controls={open ? menuId : undefined}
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

      {portalMenu}
    </div>
  );
}
