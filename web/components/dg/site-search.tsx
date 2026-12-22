import { ArrowRight, Search } from 'lucide-react';
import { cn } from '@/lib/utils';
import { Button } from './button';
import { Icon } from './icon';
import { CONTROL, boxCls } from './field';
import { TextInput } from './form';
import { Joined, JoinedAction } from './joined';

/** WP-121: short enough for the field at 320 px ("For example Rheinmetall, radar or drone" was cut to "...radar or dro"). */
const PLACEHOLDER = 'Rheinmetall, radar, drone';

/**
 * The site search (WP-86): a GET to /search, which asks tenders, funding, buyers and companies at once. `compact` is the
 * header's field (the label read out, not shown; a 44 px search button). Otherwise it is the page search (home, /search), WP-180: one
 * joined block, the label inside the field, the Search button at its end. Works without script.
 */
export function SiteSearchForm({ id, compact = false, defaultValue, className }: {
  id: string; compact?: boolean; defaultValue?: string; className?: string;
}) {
  const label = 'Search tenders, funding, buyers and companies';
  const input = (
    <input id={id} type="search" name="q" required minLength={2} maxLength={100} defaultValue={defaultValue} autoComplete="off"
      placeholder="Search" className={CONTROL} />
  );
  if (compact) {
    return (
      // WP-130: the header's search has a name of its own: on /search two landmarks were both "Site search"
      <form method="get" action="/search" role="search" aria-label="Header search" className={cn('flex min-w-0 items-end gap-2', className)}>
        <div className="flex min-w-0 flex-1 flex-col">
          <label htmlFor={id} className="sr-only">{label}</label>
          <div className={cn(boxCls(undefined, false, true), 'px-3')}>{input}</div>
        </div>
        <button type="submit" aria-label="Search" className="flex size-11 shrink-0 items-center justify-center rounded-pill bg-surface-inset text-ink">
          <Icon icon={Search} />
        </button>
      </form>
    );
  }
  return (
    <form method="get" action="/search" role="search" aria-label="Site search" className={cn('w-full min-w-0', className)}>
      <Joined>
        <TextInput id={id} type="search" name="q" label={label} required minLength={2} maxLength={100} defaultValue={defaultValue} autoComplete="off"
          placeholder={PLACEHOLDER} className="[--cell:260px] [--grow:9]" />
        <JoinedAction><Button type="submit" iconRight={ArrowRight}>Search</Button></JoinedAction>
      </Joined>
    </form>
  );
}
