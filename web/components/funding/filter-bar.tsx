import Link from 'next/link';
import { AboutData } from '../dg/about-data';
import { Button } from '../dg/button';
import { Choice, Select, TextInput } from '../dg/form';
import { Joined, JoinedAction, Switch } from '../dg/joined';
import { JoinedMenu } from '../dg/joined-menu';
import { FilterPanel } from './filter-panel';
import { COUNTRIES, CURRENCIES, FUNDER_COUNTRIES, PROGRAMMES, PROGRAMME_CODES, REGIMES, REGIME_CODES } from '@/lib/taxonomy';
import { DEFAULT_CURRENCY, DEFAULT_STATUS, MAX_QUERY_LENGTH, PARAM, WHO_VALUES, WHO_WORDS, activeFilterCount, defaultCallSort } from '@/lib/filters';
import type { CallFilters, CallStatusFilter, CountryCode } from '@/lib/types';

export type FilterGroup = 'status' | 'programme' | 'regime' | 'country' | 'cascade' | 'ukraine' | 'who';

/** WP-91: the programme choices. EDF is every call the portal files under it (EDIP's included); the Ukraine Support Instrument has its own. */
const PROGRAMME_LABEL: Partial<Record<string, string>> = { EDF: 'EDF and EDIP', 'EDIP-USI': 'EDIP USI (Ukraine Support Instrument)' };

const STATUS_OPTIONS: { value: CallStatusFilter; label: string }[] = [
  { value: 'open', label: 'Open' }, { value: 'forthcoming', label: 'Opens soon' }, { value: 'open-forthcoming', label: 'Open and forthcoming' },
  { value: 'closing-soon', label: 'Closing soon (30 days)' },
  { value: 'closed', label: 'Closed' }, { value: 'all', label: 'All' },
];
/** Budget presets, as plain numbers: they apply in the selected currency. Nothing is converted. */
/** What a menu of a filter bar shows as chosen: the names, or the first and how many more. */
export const chosen = (names: string[] | undefined, none: string) =>
  (!names?.length ? none : names.length <= 2 ? names.join(', ') : `${names[0]} and ${names.length - 1} more`);
/** The last row of a menu's panel. The list has followed every choice already; without script this button is what sends the form. */
export const MenuDone = () => <div className="flex justify-end border-t border-line pt-3"><Button type="submit" variant="secondary">Done</Button></div>;
export const ClearAll = ({ href }: { href: string }) => <Link href={href} className="inline-flex min-h-11 items-center text-small font-bold">Clear all</Link>;
/** Seven cells: four and three on a desktop. */
const CELL = '[--cell:260px]';
const LIST = 'flex min-w-0 flex-col [&_label]:min-h-9 [&_label]:pt-1.5';
const BUDGET_PRESETS = [1_000_000, 5_000_000, 10_000_000, 25_000_000, 50_000_000];

/**
 * URL-synced filter form (GET). Works without JS; FilterPanel enhances it.
 * `hide` removes groups fixed by a sub-page (e.g. a sub-page fixed to one country hides country).
 * `countries` is the list of funder countries with coverage (see fundersWithCoverage); default is all.
 */
export function FilterBar({ filters, basePath, hide = [], view, countries = FUNDER_COUNTRIES, cascadeTotal, ukraineTotal, uaNoFundingTotal }: {
  filters: CallFilters; basePath: string; hide?: FilterGroup[]; view?: string; countries?: CountryCode[];
  /** Calls with cascade funding among those that match the other filters (the API's `cascadeTotal`); absent: no count. */
  cascadeTotal?: number | null;
  /** Calls open to Ukrainian participants among those that match the other filters (the API's `ukraineTotal`); absent: no count. */
  ukraineTotal?: number | null;
  /** WP-145b: calls whose document refuses funding to Ukrainian entities among those that match the other filters; the choice shows only above 0 (or when chosen). */
  uaNoFundingTotal?: number | null;
}) {
  const show = (g: FilterGroup) => !hide.includes(g);
  const currency = filters.currency ?? DEFAULT_CURRENCY;
  // EUR first, then the other currencies we collect; a currency from the URL stays selectable.
  const currencyOptions = (CURRENCIES.includes(currency) ? [...CURRENCIES] : [...CURRENCIES, currency]).map((c) => ({ value: c, label: c }));
  const budgetOptions = BUDGET_PRESETS.map((n) => ({ value: String(n), label: `${currency} ${n / 1_000_000}M` }));
  return (
    <FilterPanel activeCount={activeFilterCount(filters)} defaults={{ [PARAM.status]: DEFAULT_STATUS }}>
      <form method="get" action={basePath} role="search" aria-label="Filter funding calls" className="flex flex-col gap-2">
        <Joined>
          <TextInput search name={PARAM.q} maxLength={MAX_QUERY_LENGTH} label="Search" placeholder="Title, call ID or keyword" defaultValue={filters.q ?? ''} className="[--cell:300px] [--grow:9]" />
          <JoinedAction><Button type="submit">Apply filters</Button></JoinedAction>
          <i aria-hidden="true" className="joined-break" />
          {show('status') && <Select name={PARAM.status} label="Status" options={STATUS_OPTIONS} defaultValue={filters.status ?? 'open'} className={CELL} />}
          {show('programme') && (
            <JoinedMenu className={CELL} legend="Programme" count={filters.programme?.length} value={chosen(filters.programme?.map((c) => PROGRAMME_LABEL[c] ?? PROGRAMMES[c].label), 'Any programme')}>
              {/* EDIP calls are filed under EDF by the portal: EDF holds them all; the Ukraine Support Instrument is offered on its own (WP-91). */}
              <div className={LIST}>{PROGRAMME_CODES.filter((p) => p !== 'EDIP').map((p) => <Choice key={p} name={PARAM.programme} value={p} label={PROGRAMME_LABEL[p] ?? PROGRAMMES[p].label} defaultChecked={filters.programme?.includes(p)} />)}</div>
              <MenuDone />
            </JoinedMenu>
          )}
          {show('regime') && (
            <JoinedMenu className={CELL} legend="Defence or dual-use" count={filters.regime?.length} value={chosen(filters.regime?.map((r) => REGIMES[r]), 'Both')}>
            {REGIME_CODES.map((r) => <Choice key={r} name={PARAM.regime} value={r} label={REGIMES[r]} defaultChecked={filters.regime?.includes(r)} />)}
            <p className="m-0 text-small text-ink-muted">
              Dual-use is our label for calls under civil programmes we treat as dual-use. It is not the programme’s label.
              See the <Link href="/methodology#s-what-defence-and-dual-use-mean-here" className="font-semibold">rule</Link> and the <Link href="/glossary#dual-use" className="font-semibold">glossary</Link>.
            </p>
              <MenuDone />
            </JoinedMenu>
          )}
          {show('country') && (
            <JoinedMenu className={CELL} legend="Funder country" count={filters.country?.length} value={chosen(filters.country?.map((c) => COUNTRIES[c]), 'Any country')}>
              <div className={LIST}>
            {countries.map((c) => (
              <Choice key={c} name={PARAM.country} value={c} defaultChecked={filters.country?.includes(c)}
                label={<span className="inline-flex gap-2"><span className="font-mono text-mono-strong">{c}</span><span className="sr-only">{'\u00a0'}</span>{COUNTRIES[c]}</span>} />
            ))}
              </div>
              <MenuDone />
            </JoinedMenu>
          )}
          {(show('who') || show('ukraine') || show('cascade')) && (
            <JoinedMenu className={CELL} legend="Who may apply" count={(filters.who ? 1 : 0) + (filters.ukraine === true ? 1 : 0) + (filters.uaNoFunding === true ? 1 : 0) + (filters.cascade === true ? 1 : 0)}
              value={chosen([...(filters.who ? [WHO_WORDS[filters.who]] : []), ...(filters.ukraine === true ? ['Open to Ukraine'] : []), ...(filters.uaNoFunding === true ? ['No funding for Ukraine'] : []), ...(filters.cascade === true ? ['Cascade funding'] : [])], 'Anyone')}>
              {show('who') && <div className={LIST}>
            <Choice type="radio" name={PARAM.who} value="" label="Anyone" defaultChecked={!filters.who} />
            {WHO_VALUES.map((w) => <Choice key={w} type="radio" name={PARAM.who} value={w} label={WHO_WORDS[w]} defaultChecked={filters.who === w} />)}
            <p className="m-0 mt-2 text-small text-ink-muted">
              From the programme’s rules and what the source states: companies (SMEs included) can take part in EDF and EDIP calls and in calls the source marks for SMEs or companies; a few EDIP calls are for contracting authorities, SEAPs and the EDA only. A call the data says nothing about is in neither.
            </p>
              </div>}
              {show('ukraine') && (
                <div className="flex flex-col gap-2 border-t border-line pt-2 first:border-t-0 first:pt-0">
                  <Switch name={PARAM.ukraine} value="true" defaultChecked={filters.ukraine === true}
                    label={`Only calls open to Ukraine${typeof ukraineTotal === 'number' ? ` (${ukraineTotal})` : ''}`} />
                  <p className="m-0 text-small text-ink-muted">
                    A call is counted only where its document, its text or its programme’s regulation says Ukrainian entities may take part.
                    A call that is not counted may still be open: its answer is unknown. See the <Link href="/glossary#open-to-ukraine" className="font-semibold">glossary</Link>.
                  </p>
            {/* WP-145: the badge "No funding for Ukrainian entities", where the call document says so. WP-145b: offered only when a call
                carries it (none on 26 Oct 2026), or when the URL chose it, so it can be unticked; an empty list then says so honestly. */}
            {((uaNoFundingTotal ?? 0) > 0 || filters.uaNoFunding === true) && (
              <Choice name={PARAM.uaNoFunding} value="true" defaultChecked={filters.uaNoFunding === true}
                label={`Only calls whose document says Ukrainian entities cannot receive funding${typeof uaNoFundingTotal === 'number' ? ` (${uaNoFundingTotal})` : ''}`} />
            )}
                </div>
              )}
              {show('cascade') && (
                <div className="flex flex-col gap-2 border-t border-line pt-2 first:border-t-0 first:pt-0">
                  <Switch name={PARAM.cascade} value="true" defaultChecked={filters.cascade === true}
                    label={`Only calls with cascade funding${typeof cascadeTotal === 'number' ? ` (${cascadeTotal})` : ''}`} />
                  <p className="m-0 text-small text-ink-muted">
                    The call passes part of its money to third parties, usually small firms, by calls of its own.
                    A call is counted only where its text or document says so; see the <Link href="/glossary#cascade-funding" className="font-semibold">glossary</Link>.
                  </p>
                </div>
              )}
              <MenuDone />
            </JoinedMenu>
          )}
          <JoinedMenu className={CELL} legend="Deadline" count={(filters.deadlineFrom ? 1 : 0) + (filters.deadlineTo ? 1 : 0)}
            value={filters.deadlineFrom || filters.deadlineTo ? `${filters.deadlineFrom ?? '…'} to ${filters.deadlineTo ?? '…'}` : 'Any date'}>
            <TextInput type="date" name={PARAM.from} label="Deadline from" defaultValue={filters.deadlineFrom ?? ''} />
            <TextInput type="date" name={PARAM.to} label="Deadline to" defaultValue={filters.deadlineTo ?? ''} hint="Dates are UTC." />
            <MenuDone />
          </JoinedMenu>
          <JoinedMenu className={CELL} legend="Budget" count={(filters.currency ? 1 : 0) + (filters.budgetMin ? 1 : 0) + (filters.budgetMax ? 1 : 0)}
            value={filters.budgetMin || filters.budgetMax
              ? `${currency} ${filters.budgetMin ? filters.budgetMin / 1_000_000 : 0}M ${filters.budgetMax ? `to ${filters.budgetMax / 1_000_000}M` : 'or more'}`
              : filters.currency ? `Stated in ${filters.currency}` : 'Any budget'}>
          <Select name={PARAM.currency} aria-label="Budget currency" placeholder="Any currency" options={currencyOptions} defaultValue={filters.currency ?? ''} />
          <Select name={PARAM.min} aria-label="Minimum budget" placeholder="No minimum" options={budgetOptions} defaultValue={filters.budgetMin?.toString() ?? ''} />
          <Select name={PARAM.max} aria-label="Maximum budget" placeholder="No maximum" options={budgetOptions} defaultValue={filters.budgetMax?.toString() ?? ''} />
          <p className="m-0 text-small text-ink-muted">
            A currency alone lists the calls that state a budget in it. A minimum or maximum is read in that currency (EUR when none is chosen) and
            leaves out calls with no stated budget. Nothing is converted.
          </p>
            <MenuDone />
          </JoinedMenu>
        </Joined>
        {/* Only a sort the visitor chose travels on: the default depends on the status, which the form may change. */}
        {filters.sort && filters.sort !== defaultCallSort(filters.status) && <input type="hidden" name={PARAM.sort} value={filters.sort} />}
        {view && <input type="hidden" name={PARAM.view} value={view} />}
        <div className="flex flex-wrap items-center gap-x-5">
          <span className="text-small text-ink-muted">Finds every word, as whole words.</span>
          <AboutData summary="What is searched">
            <p className="m-0">Titles, call IDs and the source’s topic keywords, every word as a whole word (a call the portal tags STEP is found by step); drone also finds unmanned.</p>
          </AboutData>
          {activeFilterCount(filters) > 0 && <ClearAll href={basePath} />}
        </div>
      </form>
    </FilterPanel>
  );
}
