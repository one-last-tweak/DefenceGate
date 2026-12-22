'use client';

import { useEffect, useRef } from 'react';
import { ChevronDown } from 'lucide-react';
import { cn } from '@/lib/utils';
import { Icon } from './icon';

/**
 * A cell of a joined block that opens a panel of choices (WP-180). A native `<details>`: without script it opens and closes, and what is
 * inside is sent with the form either way. From lg the panel floats over the page (it closes on a press outside, on Escape and
 * when focus leaves it, and moves to the left where it would not fit); below lg it opens in place, inside the folded filters.
 */
export function JoinedMenu({ legend, value, count = 0, wide, children, className }: {
  legend: string;
  /** What is chosen now, in words. */
  value: React.ReactNode;
  /** How many choices narrow the list. */
  count?: number;
  wide?: boolean; children: React.ReactNode; className?: string;
}) {
  const ref = useRef<HTMLDetailsElement>(null);
  const panel = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const d = ref.current;
    if (!d) return;
    const floats = () => !!panel.current && getComputedStyle(panel.current).position === 'absolute';
    // the open list of a select inside the panel is a layer of its own on the body (select.tsx)
    const inside = (n: EventTarget | null) => n instanceof Element && (d.contains(n) || n.closest('[role="listbox"]') !== null);
    const away = (e: PointerEvent) => { if (d.open && floats() && !inside(e.target)) d.open = false; };
    const left = (e: FocusEvent) => { if (d.open && floats() && e.relatedTarget && !inside(e.relatedTarget)) d.open = false; };
    const key = (e: KeyboardEvent) => {
      if (e.key !== 'Escape' || !d.open || e.defaultPrevented || !floats()) return;
      d.open = false;
      d.querySelector('summary')?.focus();
    };
    const fit = () => {
      const p = panel.current;
      if (!p || !d.open) return;
      p.style.left = '';
      if (!floats()) return;
      const over = p.getBoundingClientRect().right - (document.documentElement.clientWidth - 16);
      if (over > 0) p.style.left = `${-over}px`;
    };
    // Enter in a field of the panel, or its button: the list is asked for, the panel gets out of its way
    const sent = () => { if (floats()) d.open = false; };
    const form = d.closest('form');
    document.addEventListener('pointerdown', away, true);
    d.addEventListener('focusout', left);
    d.addEventListener('keydown', key);
    d.addEventListener('toggle', fit);
    form?.addEventListener('submit', sent);
    window.addEventListener('resize', fit);
    return () => {
      document.removeEventListener('pointerdown', away, true);
      d.removeEventListener('focusout', left);
      d.removeEventListener('keydown', key);
      d.removeEventListener('toggle', fit);
      form?.removeEventListener('submit', sent);
      window.removeEventListener('resize', fit);
    };
  }, []);

  return (
    <details ref={ref} name="joined-menu" className={cn('joined-menu group/jm', className)}>
      <summary>
        <span className="flex min-w-0 flex-col">
          <span className="joined-label">
            {legend}
            {count > 0 && <span className="ml-1.5 rounded-pill bg-open-bg px-1.5 font-mono text-label font-medium tabular-nums text-open-fg">{count}</span>}
          </span>
          <span className="truncate text-body font-semibold">{value}</span>
        </span>
        <Icon icon={ChevronDown} className="shrink-0 text-ink-muted transition-transform duration-dg group-open/jm:rotate-180" />
      </summary>
      <div ref={panel} className={cn('joined-panel', wide && 'joined-panel-wide')}>
        <fieldset className="m-0 flex min-w-0 flex-col gap-3 border-0 p-0">
          <legend className="sr-only">{legend}</legend>
          {children}
        </fieldset>
      </div>
    </details>
  );
}
