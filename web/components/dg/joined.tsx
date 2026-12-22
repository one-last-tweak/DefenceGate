import { Fieldset } from './form';
import { cn } from '@/lib/utils';

/**
 * WP-180 (owner, 22 Dec 2026: direction "B · Joined" for every page with fields): the fields of one form in one bordered block, each a
 * cell with its label inside, hairlines between them. The look is in globals.css (`.joined`): a `Field` (TextInput, Select, Textarea) that is
 * a direct child becomes a cell by itself, so the same component works in a block and on its own (inside a menu, in a card).
 *
 * A cell takes `--cell` (200 px unless a child sets its own with a class such as `[--cell:300px]`) and shares what is left of the row.
 */
export function Joined({ className, children, ...rest }: React.HTMLAttributes<HTMLDivElement>) {
  return <div className={cn('joined', className)} {...rest}>{children}</div>;
}

/** A cell that is not a field: a group of choices, a switch, a note. `wide` takes the whole row. */
export function Cell({ wide, className, children, ...rest }: { wide?: boolean } & React.HTMLAttributes<HTMLDivElement>) {
  return <div className={cn('joined-cell', wide && 'joined-wide', className)} {...rest}>{children}</div>;
}

/** The title row of a block (Settings, Team): what the fields under it are about. */
export function JoinedHead({ title, note, id, level: H = 'h2' }: { title: React.ReactNode; note?: React.ReactNode; id?: string; level?: 'h2' | 'h3' }) {
  return (
    <div className="joined-wide joined-head">
      <H id={id} className="m-0 scroll-mt-4 text-body font-bold">{title}</H>
      {note && <span className="text-small text-ink-muted">{note}</span>}
    </div>
  );
}

/** The last row of a block: its button, and what the button does. */
export function JoinedFoot({ className, children }: { className?: string; children: React.ReactNode }) {
  return <div className={cn('joined-wide joined-foot', className)}>{children}</div>;
}

/** The button at the end of a row of cells. */
export function JoinedAction({ children }: { children: React.ReactNode }) {
  return <div className="joined-action">{children}</div>;
}

/**
 * One question with a few short answers, side by side: native radios laid over their labels, so the keyboard, a form and a test see radios.
 * With `onChange` it is controlled by `value`, otherwise `defaultValue` is the first choice.
 */
export function Segmented({ name, options, value, defaultValue, onChange, error, ...field }: {
  legend: string; name: string; options: readonly { value: string; label: React.ReactNode }[]; id?: string; hint?: string; error?: string; className?: string;
  value?: string; defaultValue?: string; onChange?: (value: string) => void;
}) {
  return (
    <Fieldset {...field} error={error}>
      <div className="seg">
        {options.map((o) => (
          <label key={o.value}>
            <input type="radio" name={name} value={o.value} aria-invalid={error ? true : undefined}
              {...(onChange ? { checked: value === o.value, onChange: () => onChange(o.value) } : { defaultChecked: defaultValue === o.value })} />
            <span>{o.label}</span>
          </label>
        ))}
      </div>
    </Fieldset>
  );
}

/** An on/off choice: a native checkbox drawn as a switch, the label at its left. */
export function Switch({ label, hint, className, ...rest }: { label: React.ReactNode; hint?: React.ReactNode } & Omit<React.InputHTMLAttributes<HTMLInputElement>, 'type'>) {
  return (
    <label className={cn('switch', className)}>
      <span className="flex min-w-0 flex-col">
        <span className="font-semibold">{label}</span>
        {hint && <span className="text-small text-ink-muted">{hint}</span>}
      </span>
      <input type="checkbox" {...rest} />
      <span aria-hidden="true" className="switch-track" />
    </label>
  );
}
