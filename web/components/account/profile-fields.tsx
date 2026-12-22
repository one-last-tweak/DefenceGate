import { BUYER_COUNTRIES, TENDER_SCOPES } from '@/lib/taxonomy';
import { CADENCE_LABEL, ROLE_LABEL } from '@/lib/account-format';
import type { Cadence, Profile, Role } from '@/lib/types';
import { Choice, Fieldset, Select } from '../dg/form';
import { Segmented } from '../dg/joined';

const trackValue = (p: Profile): 'tenders' | 'funding' | 'both' =>
  p.tracks.length === 1 ? p.tracks[0] : 'both';

/**
 * The five profile fields, shared by the welcome page and Settings. Plain form controls: the form posts to a
 * server action and works without script. The cells of a `Joined` block (WP-180). Free-text fields do not exist on purpose.
 */
export function ProfileFields({ profile }: { profile: Profile }) {
  const tracks = trackValue(profile);
  // A saved code that is not in the buyer-country list stays selectable, so saving never drops it.
  const extra = profile.countries.filter((c) => !(c in BUYER_COUNTRIES));
  const countries = [...Object.keys(BUYER_COUNTRIES), ...extra];
  return (
    <>
      <Select
        name="role" label="Your role" defaultValue={profile.role ?? 'supplier'}
        options={(Object.keys(ROLE_LABEL) as Role[]).map((r) => ({ value: r, label: ROLE_LABEL[r] }))}
      />
      <Select
        name="cadence" label="How often should alerts reach you?" defaultValue={profile.cadence} className="[--cell:260px]"
        hint="The default for searches you save later. Each search can have its own."
        options={(Object.keys(CADENCE_LABEL) as Cadence[]).map((c) => ({ value: c, label: CADENCE_LABEL[c] }))}
      />
      <Segmented legend="What do you want to follow?" name="tracks" defaultValue={tracks}
        options={[{ value: 'tenders', label: 'Tenders' }, { value: 'funding', label: 'Funding calls' }, { value: 'both', label: 'Both' }]} />
      <Fieldset legend="Scope">
        <Choice type="radio" name="scope" value="core" label="Defence only" hint={TENDER_SCOPES.core.hint} defaultChecked={profile.scope === 'core'} />
        <Choice type="radio" name="scope" value="all" label="Include dual-use and supply notices" hint={TENDER_SCOPES.supply.hint} defaultChecked={profile.scope === 'all'} />
      </Fieldset>
      <Fieldset columns legend="Countries (optional, up to 20)">
        {countries.map((c) => (
          <Choice key={c} name="countries" value={c} defaultChecked={profile.countries.includes(c)}
            label={<span className="inline-flex gap-2"><span className="font-mono text-mono-strong">{c}</span><span className="sr-only">{'\u00a0'}</span>{BUYER_COUNTRIES[c] ?? ''}</span>} />
        ))}
      </Fieldset>
    </>
  );
}
