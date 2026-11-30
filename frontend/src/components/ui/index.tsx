import { type ButtonHTMLAttributes, type InputHTMLAttributes, type ReactNode, type SelectHTMLAttributes, type TextareaHTMLAttributes, useEffect, useId, useRef } from 'react'
import { AlertTriangle, CheckCircle2, Info, Loader2, X } from 'lucide-react'

const cx = (...classes: Array<string | false | null | undefined>) => classes.filter(Boolean).join(' ')

type Variant = 'primary' | 'secondary' | 'danger' | 'ghost'

const variants: Record<Variant, string> = {
  primary: 'bg-brand-600 text-white hover:bg-brand-700 disabled:bg-slate-300',
  secondary: 'bg-white text-ink ring-1 ring-slate-300 hover:bg-slate-50 disabled:text-slate-400',
  danger: 'bg-danger text-white hover:bg-red-700 disabled:bg-slate-300',
  ghost: 'text-brand-700 hover:bg-brand-50 disabled:text-slate-400',
}

interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: Variant
  busy?: boolean
  icon?: ReactNode
}

/** Classes de botão para links de navegação (evita botão dentro de link). */
const buttonClass = (variant: Variant = 'primary', className?: string) =>
  cx('inline-flex min-h-10 items-center justify-center gap-2 rounded-lg px-4 py-2 text-sm font-semibold transition', variants[variant], className)

const Button = ({ variant = 'primary', busy, icon, className, children, disabled, type = 'button', ...rest }: ButtonProps) => (
  <button
    type={type}
    className={cx('inline-flex min-h-10 items-center justify-center gap-2 rounded-lg px-4 py-2 text-sm font-semibold transition disabled:cursor-not-allowed', variants[variant], className)}
    disabled={disabled || busy}
    aria-busy={busy || undefined}
    {...rest}
  >
    {busy ? <Loader2 className="size-4 animate-spin" aria-hidden /> : icon}
    {children}
  </button>
)

const Card = ({ title, actions, children, className }: { title?: ReactNode; actions?: ReactNode; children: ReactNode; className?: string }) => (
  <section className={cx('rounded-xl bg-white p-4 shadow-sm ring-1 ring-slate-200 sm:p-6', className)}>
    {(title || actions) && (
      <header className="mb-4 flex flex-wrap items-center justify-between gap-2">
        {title && <h2 className="text-lg font-semibold">{title}</h2>}
        {actions && <div className="flex flex-wrap gap-2">{actions}</div>}
      </header>
    )}
    {children}
  </section>
)

const Field = ({ label, hint, error, children }: { label: string; hint?: string; error?: string; children: (id: string, describedBy?: string) => ReactNode }) => {
  const id = useId()
  const hintId = hint || error ? `${id}-hint` : undefined
  return (
    <div className="flex flex-col gap-1">
      <label htmlFor={id} className="text-sm font-medium text-slate-700">{label}</label>
      {children(id, hintId)}
      {(hint || error) && <p id={hintId} className={cx('text-xs', error ? 'text-danger' : 'text-slate-500')}>{error ?? hint}</p>}
    </div>
  )
}

const inputClass = 'w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-ink disabled:bg-slate-100 disabled:text-slate-500'

const Input = (props: InputHTMLAttributes<HTMLInputElement>) => <input {...props} className={cx(inputClass, props.className)} />
const Textarea = (props: TextareaHTMLAttributes<HTMLTextAreaElement>) => <textarea rows={3} {...props} className={cx(inputClass, props.className)} />
const Select = (props: SelectHTMLAttributes<HTMLSelectElement>) => <select {...props} className={cx(inputClass, props.className)} />

const Checkbox = ({ label, checked, onChange, disabled, hint }: { label: string; checked: boolean; onChange: (value: boolean) => void; disabled?: boolean; hint?: string }) => (
  <label className={cx('flex items-start gap-2 text-sm', disabled && 'text-slate-500')}>
    <input type="checkbox" className="mt-0.5 size-4 accent-brand-600" checked={checked} disabled={disabled} onChange={(event) => onChange(event.target.checked)} />
    <span>{label}{hint && <span className="block text-xs text-slate-500">{hint}</span>}</span>
  </label>
)

type Tone = 'success' | 'pending' | 'danger' | 'neutral' | 'info'

const tones: Record<Tone, string> = {
  success: 'bg-brand-100 text-brand-800',
  pending: 'bg-amber-100 text-amber-900',
  danger: 'bg-red-100 text-red-800',
  neutral: 'bg-slate-200 text-slate-800',
  info: 'bg-sky-100 text-sky-900',
}

const Badge = ({ tone = 'neutral', children }: { tone?: Tone; children: ReactNode }) => (
  <span className={cx('inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-xs font-semibold', tones[tone])}>{children}</span>
)

const alertIcons = { success: CheckCircle2, pending: AlertTriangle, danger: AlertTriangle, neutral: Info, info: Info }

const Alert = ({ tone = 'info', title, children }: { tone?: Tone; title?: string; children?: ReactNode }) => {
  const Icon = alertIcons[tone]
  return (
    <div role={tone === 'danger' ? 'alert' : 'status'} className={cx('flex gap-3 rounded-lg p-3 text-sm', tones[tone])}>
      <Icon className="mt-0.5 size-4 shrink-0" aria-hidden />
      <div className="min-w-0">
        {title && <p className="font-semibold">{title}</p>}
        {children}
      </div>
    </div>
  )
}

const Spinner = ({ label = 'Carregando…' }: { label?: string }) => (
  <div role="status" className="flex items-center gap-2 p-6 text-sm text-slate-600">
    <Loader2 className="size-5 animate-spin" aria-hidden /> {label}
  </div>
)

const Empty = ({ title, children }: { title: string; children?: ReactNode }) => (
  <div className="rounded-lg border border-dashed border-slate-300 p-6 text-center text-sm text-slate-600">
    <p className="font-semibold text-ink">{title}</p>
    {children}
  </div>
)

const Stat = ({ label, value, hint, tone }: { label: string; value: ReactNode; hint?: ReactNode; tone?: Tone }) => (
  <div className="rounded-xl bg-white p-4 shadow-sm ring-1 ring-slate-200">
    <p className="text-sm text-slate-600">{label}</p>
    <p className={cx('mt-1 text-2xl font-bold tabular-nums', tone === 'pending' && 'text-pending', tone === 'danger' && 'text-danger', tone === 'success' && 'text-brand-700')}>{value}</p>
    {hint && <p className="mt-1 text-xs text-slate-500">{hint}</p>}
  </div>
)

interface TabItem {
  id: string
  label: string
}

const Tabs = ({ items, active, onChange }: { items: TabItem[]; active: string; onChange: (id: string) => void }) => (
  <div role="tablist" aria-label="Seções" className="no-print -mx-1 flex gap-1 overflow-x-auto border-b border-slate-200 px-1">
    {items.map((item) => (
      <button
        key={item.id}
        role="tab"
        type="button"
        aria-selected={active === item.id}
        onClick={() => onChange(item.id)}
        className={cx('whitespace-nowrap border-b-2 px-3 py-2 text-sm font-medium', active === item.id ? 'border-brand-600 text-brand-700' : 'border-transparent text-slate-600 hover:text-ink')}
      >
        {item.label}
      </button>
    ))}
  </div>
)

const Modal = ({ title, open, onClose, children, footer }: { title: string; open: boolean; onClose: () => void; children: ReactNode; footer?: ReactNode }) => {
  const ref = useRef<HTMLDialogElement>(null)
  useEffect(() => {
    const dialog = ref.current
    if (!dialog) return
    if (open && !dialog.open) dialog.showModal()
    if (!open && dialog.open) dialog.close()
  }, [open])
  return (
    <dialog ref={ref} onClose={onClose} className="m-auto w-[calc(100%-2rem)] max-w-xl rounded-xl p-0 shadow-xl backdrop:bg-slate-900/50">
      <div className="flex items-center justify-between border-b border-slate-200 px-5 py-3">
        <h2 className="text-base font-semibold">{title}</h2>
        <button type="button" onClick={onClose} className="rounded p-1 text-slate-500 hover:bg-slate-100" aria-label="Fechar"><X className="size-5" /></button>
      </div>
      <div className="max-h-[70vh] overflow-y-auto px-5 py-4">{open && children}</div>
      {footer && <div className="flex flex-wrap justify-end gap-2 border-t border-slate-200 px-5 py-3">{footer}</div>}
    </dialog>
  )
}

const ProgressBar = ({ value, label }: { value: number; label: string }) => (
  <div>
    <div className="h-2.5 w-full overflow-hidden rounded-full bg-slate-200" role="progressbar" aria-label={label} aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round(value)}>
      <div className="h-full rounded-full bg-brand-600 transition-all" style={{ width: `${Math.min(100, Math.max(0, value))}%` }} />
    </div>
  </div>
)

export { cx, buttonClass, Button, Card, Field, Input, Textarea, Select, Checkbox, Badge, Alert, Spinner, Empty, Stat, Tabs, Modal, ProgressBar }
export type { Tone, TabItem }
