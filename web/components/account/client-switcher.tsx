import { Joined, JoinedAction } from '../dg/joined';
import { Button } from '../dg/button';
import { Select } from '../dg/form';
import type { ClientProfile } from '@/lib/workspace';
import { chooseClient } from '@/app/(app)/app/team/actions';

/**
 * WP-157: which client profile the searches, the shortlist and the company report work on. A form (works without script); the
 * choice is a cookie of this site, checked by the API at every use.
 */
export function ClientSwitcher({ clients, active, back }: { clients: ClientProfile[]; active: ClientProfile | null; back: string }) {
  if (clients.length === 0) return null;
  return (
    <form action={chooseClient} data-client-switcher>
      <input type="hidden" name="back" value={back} />
      <Joined>
      <Select name="clientId" label="Working on" defaultValue={active?.id ?? ''}
        options={[{ value: '', label: 'All clients' }, ...clients.map((c) => ({ value: c.id, label: c.name }))]} />
      <JoinedAction><Button type="submit" variant="secondary">Show</Button></JoinedAction>
      </Joined>
    </form>
  );
}
