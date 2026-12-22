import { useId } from 'react';
import { ChevronDown, CircleAlert, Search } from 'lucide-react';
import { cn } from '@/lib/utils';
import { Icon } from './icon';
import { CONTROL, Field, boxCls, type FieldProps } from './field';
import { ListboxSelect } from './select';

export function TextInput({ label, hint, error, className, search, ...rest }: FieldProps & { search?: boolean } & React.InputHTMLAttributes<HTMLInputElement>) {
  const auto = useId(); const id = rest.id ?? auto;
  return (
    <Field id={id} label={label} hint={hint} error={error} className={className}>
      <div className={boxCls(error, rest.disabled, search)}>
        {search && <Icon icon={Search} className="shrink-0 text-ink-muted" />}
        <input id={id} type={search ? 'search' : 'text'} aria-invalid={!!error || undefined} aria-describedby={error || hint ? `${id}-help` : undefined} className={CONTROL} {...rest} />
      </div>
    </Field>
  );
}

/**
 * The branded select: the native `<select>` is the control and the one element the label points at; with script and a mouse
 * its opened list is a listbox of our own (`ListboxSelect`, select.tsx), on a phone and without script the system picker.
 */
export function Select({ label, hint, error, className, options, placeholder, ...rest }: FieldProps & { options: { value: string; label: string }[]; placeholder?: string } & React.SelectHTMLAttributes<HTMLSelectElement>) {
  const auto = useId(); const id = rest.id ?? auto;
  return (
    <Field id={id} label={label} hint={hint} error={error} className={className}>
      <div className={cn(boxCls(error, rest.disabled), 'relative')}>
        <ListboxSelect {...rest} id={id} options={options} placeholder={placeholder} accessibleName={label ?? rest['aria-label']}
          aria-invalid={!!error || undefined} aria-describedby={error || hint ? `${id}-help` : undefined} />
      </div>
    </Field>
  );
}

export function Textarea({ label, hint, error, className, ...rest }: FieldProps & React.TextareaHTMLAttributes<HTMLTextAreaElement>) {
  const auto = useId(); const id = rest.id ?? auto;
  return (
    <Field id={id} label={label} hint={hint} error={error} className={className}>
      <textarea id={id} aria-invalid={!!error || undefined} className={cn(boxCls(error, rest.disabled), 'dg-area h-auto min-h-28 rounded-md px-4 py-3 font-sans text-body text-ink')} {...rest} />
    </Field>
  );
}

/** Native checkbox/radio, 24px (WP-87: the box itself meets the 24 px target size, not only its 44 px label row), ink border, primary fill when checked. */
export function Choice({ type = 'checkbox', label, hint, ...rest }: { type?: 'checkbox' | 'radio'; label: React.ReactNode; hint?: string } & Omit<React.InputHTMLAttributes<HTMLInputElement>, 'type'>) {
  return (
    <label className={cn('flex min-h-11 cursor-pointer items-start gap-2.5 pt-3 text-body', rest.disabled && 'cursor-not-allowed text-ink-muted')}>
      <input type={type} className={cn('size-6 shrink-0 cursor-[inherit] border-strong border-ink accent-primary', type === 'checkbox' ? 'rounded-[6px]' : 'rounded-pill')} {...rest} />
      <span className="flex flex-col">
        <span>{label}</span>
        {hint && <span className="text-small text-ink-muted">{hint}</span>}
      </span>
    </label>
  );
}

/**
 * A group of radios or checkboxes under one question. With `id`, a `hint` and an `error` are tied to the group (`aria-describedby`
 * on the fieldset, read when focus enters it) and the error is shown inside it, as for a single field (WP-58).
 */
export function Fieldset({ legend, hint, error, id, children, className, columns }: {
  legend: string; hint?: string; error?: string; id?: string; children: React.ReactNode; className?: string;
  /** Many short choices (countries, certificates): side by side where there is room. */
  columns?: boolean;
}) {
  const hintId = id && hint ? `${id}-hint` : undefined;
  const errorId = id && error ? `${id}-error` : undefined;
  return (
    // the id is the target of the results' links to a question (`/readiness/supplier#q-<field>`): without it those links led nowhere (WP-68)
    <fieldset id={id} aria-describedby={[hintId, errorId].filter(Boolean).join(' ') || undefined} className={cn('m-0 flex min-w-0 flex-col border-0 p-0', className)}>
      <legend className="dg-legend mb-2 p-0 text-label text-ink">{legend}</legend>
      {hint && <p id={hintId} className="dg-hint m-0 max-w-prose text-small text-ink-muted">{hint}</p>}
      {error && <p id={errorId} className="m-0 flex items-center gap-1 text-small font-bold text-alert"><Icon icon={CircleAlert} size="inline" />{error}</p>}
      <div className={cn('dg-opts min-w-0', columns ? 'grid gap-x-6 sm:grid-cols-2 lg:grid-cols-3' : 'flex flex-col')}>{children}</div>
    </fieldset>
  );
}
