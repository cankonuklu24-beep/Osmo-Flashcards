import { useCallback, useEffect, useId, useLayoutEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { Check, ChevronDown } from 'lucide-react';

interface MenuPosition {
  left: number;
  top?: number;
  bottom?: number;
  maxHeight: number;
  placement: 'below' | 'above';
}

const MENU_GAP = 6;
const VIEWPORT_PADDING = 12;
const PREFERRED_MAX_HEIGHT = 320;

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
  const menuRef = useRef<HTMLDivElement>(null);
  const optionRefs = useRef<Array<HTMLButtonElement | null>>([]);
  const menuId = useId();
  const [position, setPosition] = useState<MenuPosition | null>(null);

  const selectedOption = options.find((o) => o.value === value) ?? options[0];

  // The menu is rendered in a portal on <body> with fixed positioning, so it can never be
  // clipped or covered by neighbouring cards (cards use backdrop-filter, which traps z-index).
  const updatePosition = useCallback(() => {
    const trigger = triggerRef.current;
    if (!trigger) return;
    const rect = trigger.getBoundingClientRect();
    const viewportH = window.innerHeight;
    const viewportW = window.innerWidth;
    const spaceBelow = viewportH - rect.bottom - MENU_GAP - VIEWPORT_PADDING;
    const spaceAbove = rect.top - MENU_GAP - VIEWPORT_PADDING;
    const naturalHeight = menuRef.current?.scrollHeight ?? PREFERRED_MAX_HEIGHT;
    const wanted = Math.min(naturalHeight, PREFERRED_MAX_HEIGHT);
    const placeBelow = spaceBelow >= wanted || spaceBelow >= spaceAbove;
    const maxHeight = Math.max(120, Math.min(PREFERRED_MAX_HEIGHT, placeBelow ? spaceBelow : spaceAbove));
    const menuWidth = menuRef.current?.offsetWidth ?? 200;
    const left = Math.max(
      VIEWPORT_PADDING,
      Math.min(rect.left, viewportW - menuWidth - VIEWPORT_PADDING),
    );
    setPosition(
      placeBelow
        ? { left, top: rect.bottom + MENU_GAP, maxHeight, placement: 'below' }
        : { left, bottom: viewportH - rect.top + MENU_GAP, maxHeight, placement: 'above' },
    );
  }, []);

  useLayoutEffect(() => {
    if (!open) return;
    updatePosition();
    // Re-measure once the menu has rendered with its real size
    const raf = requestAnimationFrame(updatePosition);
    window.addEventListener('resize', updatePosition);
    window.addEventListener('scroll', updatePosition, true);
    return () => {
      cancelAnimationFrame(raf);
      window.removeEventListener('resize', updatePosition);
      window.removeEventListener('scroll', updatePosition, true);
    };
  }, [open, updatePosition, options.length]);

  // Close on outside click
  useEffect(() => {
    if (!open) return;
    const onPointerDown = (e: PointerEvent) => {
      const target = e.target as Node;
      const insideTrigger = containerRef.current?.contains(target);
      const insideMenu = menuRef.current?.contains(target);
      if (!insideTrigger && !insideMenu) {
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

      {typeof document !== 'undefined' &&
        createPortal(
      <div
        ref={menuRef}
        id={menuId}
        role="listbox"
        aria-label={ariaLabel}
        aria-hidden={!open}
        data-hud-dropdown="true"
        style={{
          position: 'fixed',
          left: position?.left ?? 0,
          top: position?.top,
          bottom: position?.bottom,
          maxHeight: position?.maxHeight ?? PREFERRED_MAX_HEIGHT,
          zIndex: 1000,
        }}
        className={`va-modal max-w-[calc(100vw-1.5rem)] overflow-y-auto overscroll-contain p-1.5 shadow-xl transition-[opacity,transform] duration-150 ${
          position?.placement === 'above' ? 'origin-bottom-left' : 'origin-top-left'
        } ${minMenuWidthClass} ${
          open && position
            ? 'pointer-events-auto scale-100 opacity-100'
            : 'pointer-events-none scale-95 opacity-0 invisible'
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
      </div>,
          document.body,
        )}
    </div>
  );
}
