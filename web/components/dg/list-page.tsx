import { formatNumber } from '@/lib/format';
import type { Crumb } from '@/lib/seo';
import { EmptyState } from './feedback';
import { PageHeader } from './page-header';
import { Pagination } from './pagination';
import { Button } from './button';
import { ResultTools } from './download-link';
import { FilterNotices } from './filter-notices';
import { SortSelect } from '../funding/filter-panel';
import { LiveListScope, ResultsRegion } from './live-list';

/** WP-180: the filters in one joined block over the list, the results under it at the full width. */
export const FILTER_BLOCK = 'flex min-w-0 flex-col gap-3';
/** Save the search and take the result away: one row over the results. */
export const TOOL_ROW = 'flex min-w-0 flex-wrap items-center gap-x-5 gap-y-2 [&>[data-extra]:empty]:hidden [&>[data-extra]:has(form)]:basis-full';

/**
 * A keyboard's way past the filters to the results (WP-58; 59 Tab presses to the first call on /funding before): the first stop of
 * the filters here, before the chips on the call lists. Hidden until it has focus; the results stay after the filters in the
 * DOM, so the reading order and the layout do not change.
 */
export function SkipToResults() {
  return (
    <a href="#results" className="sr-only focus:not-sr-only focus:inline-flex focus:min-h-11 focus:items-center focus:self-start focus:rounded-pill focus:bg-surface focus:px-5 focus:font-bold">
      Skip to results
    </a>
  );
}

/**
 * Shared shell of the tenders and buyers directories, the same layout as /funding: breadcrumbs, header,
 * filter block, results (count, sort, items, pagination). `children` are the <li> items.
 */
export function ListPage({
  crumbs, title, intro, head, meta, scope, listNote, filterBar, filterExtra, exportHref, exportStatus, noun, nounOne, page, pageSize, total, sort, clearHref, emptyTitle, emptyText, hrefFor, footnote, notices = [], totalText, reachable, limitNote, calendarHref = '/calendar?kind=tenders', feedHref, subscribe, children,
}: {
  /** WP-87: the calendar and the Atom feed of this result, with its filters. */
  calendarHref?: string; feedHref?: string;
  /** WP-90: the "Subscribe to this search" control, above the results whatever their number. */
  subscribe?: React.ReactNode;
  crumbs: Crumb[]; title: string; intro?: string; meta?: string; filterBar: React.ReactNode;
  /** Under the title in place of (or after) the intro: the tabs of Companies (WP-86). */
  head?: React.ReactNode;
  /** Said above the results: what the list shows when that is a default the visitor did not choose. */
  scope?: React.ReactNode;
  /** One line that holds for every card of the list (said once instead of on each card), shown above the cards. */
  listNote?: React.ReactNode;
  /** Rendered under the filters (the save-search island). */
  filterExtra?: React.ReactNode;
  /** The CSV of the current result; shown under the filters when there are results. */
  exportHref?: string;
  /** The status filter of that result (it sets the file's row cap). */
  exportStatus?: string;
  noun: string; page: number; pageSize: number; total: number;
  /** WP-174 (F29): the noun of a list of one ("Showing 1–1 of 1 tenders" read "1 tender"). */
  nounOne?: string;
  sort: { value: string; options: { value: string; label: string }[] };
  clearHref: string; emptyTitle: string; emptyText: React.ReactNode; hrefFor: (page: number) => string;
  footnote?: React.ReactNode;
  /** Parameters that were not used (see lib/filters.ts ignoredFilters). */
  notices?: string[];
  /** The total as words when it is not an exact count ("10,000 or more", "at least 10,000"). */
  totalText?: string;
  /** How many results the pager can reach when the list stops short of its total (`maxOffset`); the total when absent. */
  reachable?: number;
  /** Said above the pager when the list stops short of its results (lib/list-count.ts cutSentence). */
  limitNote?: string | null;
  children: React.ReactNode;
}) {
  const from = total === 0 ? 0 : (page - 1) * pageSize + 1;
  const to = Math.min(total, page * pageSize);
  // An empty result has one heading, the empty state's: the count line is then a paragraph, not a second h2.
  const Count = total === 0 ? 'p' : 'h2';
  return (
    <>
      <PageHeader crumbs={crumbs} title={title} lead={intro} meta={meta}>{head}</PageHeader>

      <LiveListScope>
      <div className="flex flex-col gap-6">
        <div className={FILTER_BLOCK}>
          <SkipToResults />
          {filterBar}
        </div>
        <ResultsRegion id="results" tabIndex={-1} aria-labelledby="results-heading" className="flex min-w-0 flex-col gap-4 outline-none">
          {scope}
          <div className="flex flex-wrap items-center gap-3">
            <Count id="results-heading" className="m-0 mr-auto text-body font-semibold" aria-live="polite">
              {total === 0 ? `No ${noun}` : total === 1 && totalText === undefined && nounOne ? `1 ${nounOne}` : `Showing ${formatNumber(from)}–${formatNumber(to)} of ${totalText ?? formatNumber(total)} ${noun}`}
            </Count>
            <SortSelect value={sort.value} options={sort.options} />
          </div>
          <FilterNotices notices={notices} />
          {/* WP-106 (p09): the tools before the results, not after 38,000 px of them on a phone */}
          {(filterExtra || (exportHref && total > 0)) && (
            <div className={TOOL_ROW}>
              {filterExtra && <div data-extra>{filterExtra}</div>}
              {exportHref && total > 0 && <ResultTools csvHref={exportHref} calendarHref={calendarHref} feedHref={feedHref} compact total={total} status={exportStatus} atLeast={totalText !== undefined} />}
            </div>
          )}
          {subscribe}
          {total > 0 && listNote}
          {total === 0 ? (
            <EmptyState title={emptyTitle} action={<Button variant="secondary" href={clearHref}>Clear filters</Button>}>{emptyText}</EmptyState>
          ) : (
            <ul className="m-0 flex list-none flex-col gap-4 p-0">{children}</ul>
          )}
          {limitNote && <p className="m-0 max-w-prose text-small text-ink-muted">{limitNote}</p>}
          <Pagination page={page} total={reachable ?? total} pageSize={pageSize} hrefFor={hrefFor} />
          {footnote && (typeof footnote === 'string' ? <p className="m-0 max-w-prose text-small text-ink-muted">{footnote}</p> : footnote)}
        </ResultsRegion>
      </div>
      </LiveListScope>
    </>
  );
}
