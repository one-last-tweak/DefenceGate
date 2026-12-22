import { cpvTitle } from './cpv';
import { displayName } from './display-name';
import { programmeNameOf } from './format';
import { BUYER_COUNTRIES, COUNTRIES, countryName } from './taxonomy';

/**
 * WP-174 (QA 24 Nov 2026, A-3, B-18): headings a reader can use in the change feed and on /changes. A notice titled only with
 * its reference ("DAF_2026_000182") says what it buys by its main code first; a title in capitals is drawn in sentence case
 * (lib/display-name.ts); a funding call titled by its stage alone ("Short proposal") names its programme.
 */

/** A title that is a reference and nothing else: one token with a digit in it ("DAF_2026_000182", "2026/AR44U/00005142E"). */
export function isReferenceOnly(title: string | null | undefined): boolean {
  const t = (title ?? '').trim();
  return t.length > 0 && !/\s/.test(t) && /\d/.test(t);
}

/** The countries a TED title can open with: in English, and in the languages of the notices (eForms writes the prefix in the notice's language). */
const ENGLISH = new Set([...Object.values(COUNTRIES), ...Object.values(BUYER_COUNTRIES)].map((n) => n.toLowerCase()));
const NATIVE = new Set(['Czech Republic',
  'Polska', 'Deutschland', 'España', 'România', 'Česko', 'Česká republika', 'Slovensko', 'Magyarország', 'Sverige', 'Suomi', 'Nederland',
  'België', 'Belgique', 'Lietuva', 'Latvija', 'Eesti', 'Italia', 'Danmark', 'Norge', 'Ελλάδα', 'България', 'Hrvatska', 'Slovenija',
  'Österreich', 'Éire', 'Κύπρος', 'Suisse', 'Schweiz', 'Svizzera', 'Ísland'].map((n) => n.toLowerCase()));

/**
 * WP-130: what a tender title says is bought, without the place TED puts first: "France-Toulon: Microwave tubes and equipment" (the
 * older English titles) and "Italy – Individual and support equipment – <the buyer's title>" (eForms, also in the notice's language:
 * "Polska – Pojazdy wojskowe …"). A title without such a prefix is returned as it is; one that is only the place gives ''.
 */
export function tenderSubject(title: string, country?: string | null): string {
  const s = title.trim();
  // WP-181: another country's name is part of the subject ("Ukraine – Lieferung ..." of a German buyer), not TED's prefix
  const place = (w: string) => {
    const n = w.trim().toLowerCase();
    return NATIVE.has(n) || (country ? n === countryName(country).toLowerCase() : ENGLISH.has(n));
  };
  const colon = s.indexOf(':');
  if (colon > 0 && !/\s[–—-]\s/.test(s.slice(0, colon)) && place(s.slice(0, colon).split('-')[0])) return s.slice(colon + 1).trim();
  if (!s.includes(':') && /^[^\s-]+(?:\s[^\s-]+)?-\S+$/.test(s) && place(s.split('-')[0])) return '';
  const head = s.split(/\s[–—-]\s/)[0];
  return head !== s && place(head) ? s.slice(head.length).replace(/^\s[–—-]\s/, '').trim() : s;
}

/**
 * WP-181 (owner, 22 Dec 2026): the one way a tender's title is drawn on a page. TED puts the country first and the national portals do not;
 * every row and page names the country beside the title, so the title starts with what is bought. Drawn only: the evidence record, the
 * exports and the API keep the title as published.
 */
export function tenderName(title: string, country?: string | null): string {
  const drawn = displayName(title);
  return tenderSubject(drawn, country) || drawn;
}

export function noticeHeading(t: { title: string; country?: string | null; cpvCodes?: string[] | null; cpvTitles?: Record<string, string> | null }): string {
  const title = tenderName(t.title, t.country);
  if (!isReferenceOnly(t.title)) return title;
  const main = t.cpvCodes?.[0];
  const what = main ? (t.cpvTitles?.[main] ?? cpvTitle(main)) : null;
  return what ? `${what} (${title})` : title;
}

/** Titles that name a stage of a call, not the call ("Short proposal", "Full proposals", "Cut-off 2"). */
const STAGE_ONLY = /^(?:(?:short|full|first|second) (?:proposals?|applications?)|proposals?|applications?|(?:step|stage|phase|cut-?off|round) ?\d*)$/i;

/** A call titled by its stage alone ("Short proposal") is read with its programme's name ("EIC Accelerator: Short proposal"). */
export function callHeading(c: { title: string; programme?: string; programmeName: string }): string {
  const title = displayName(c.title);
  const programme = programmeNameOf(c);
  return programme && STAGE_ONLY.test(title.trim()) ? `${programme}: ${title}` : title;
}
