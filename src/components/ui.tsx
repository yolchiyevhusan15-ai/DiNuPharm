import { AlertTriangle, ArrowUpRight, CheckCircle2, CircleDashed, Info, Search, SlidersHorizontal, X } from 'lucide-react'
import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useId,
  useMemo,
  useRef,
  useState,
  type ButtonHTMLAttributes,
  type KeyboardEvent,
  type ReactNode,
} from 'react'
import { Link, type LinkProps } from 'react-router'
import {
  EVIDENCE_HELP,
  EVIDENCE_LABEL,
  NOT_ESTABLISHED,
  ORIGIN_LABEL,
  STATUS_LABEL,
  VERIFICATION_HELP,
  VERIFICATION_LABEL,
  formulaParts,
} from '../lib/labels'
import type { EvidenceLevel, OriginStatus, RecordStatus, VerificationStatus } from '../lib/types'
import { tr, trd, trn } from '../lib/i18n'

export const cx = (...parts: (string | false | null | undefined)[]) => parts.filter(Boolean).join(' ')

/* ------------------------------------------------------------ layout */

export function Card({
  children,
  className,
  as: Tag = 'div',
  padded = true,
}: {
  children: ReactNode
  className?: string
  as?: 'div' | 'section' | 'article' | 'li'
  padded?: boolean
}) {
  return (
    <Tag className={cx('rounded-card border border-line bg-white shadow-card', padded && 'p-5 sm:p-6', className)}>
      {children}
    </Tag>
  )
}

export function PageHeader({
  eyebrow,
  title,
  lead,
  actions,
}: {
  eyebrow?: string
  title: ReactNode
  lead?: ReactNode
  actions?: ReactNode
}) {
  return (
    <header className="mb-6 flex flex-col gap-4 sm:mb-8 lg:flex-row lg:items-end lg:justify-between">
      <div className="min-w-0">
        {eyebrow && (
          <p className="mb-2 text-xs font-semibold tracking-[0.14em] text-botanical uppercase">{eyebrow}</p>
        )}
        <h1 className="text-2xl font-bold sm:text-[1.9rem]">{title}</h1>
        {lead && <p className="mt-2 max-w-3xl text-[0.95rem] text-subtle">{lead}</p>}
      </div>
      {actions && <div className="flex shrink-0 flex-wrap items-center gap-2">{actions}</div>}
    </header>
  )
}

export function SectionTitle({ children, hint, action }: { children: ReactNode; hint?: ReactNode; action?: ReactNode }) {
  return (
    <div className="mb-3 flex flex-col gap-1.5 sm:flex-row sm:items-end sm:justify-between sm:gap-3">
      <div className="min-w-0">
        <h2 className="text-lg font-semibold">{children}</h2>
        {hint && <p className="mt-0.5 text-sm text-subtle">{hint}</p>}
      </div>
      {action}
    </div>
  )
}

/* ----------------------------------------------------------- buttons */

type Variant = 'primary' | 'secondary' | 'ghost' | 'danger'
const VARIANT: Record<Variant, string> = {
  primary: 'bg-forest text-white hover:bg-forest-soft active:bg-forest-deep shadow-sm',
  secondary: 'bg-white text-forest border border-line hover:border-botanical hover:bg-botanical-tint/40',
  ghost: 'text-forest hover:bg-botanical-tint/60',
  danger: 'bg-white text-danger border border-danger/30 hover:bg-danger-tint',
}
const btnBase =
  'inline-flex min-h-10 items-center justify-center gap-2 rounded-lg px-3.5 py-2 text-sm font-semibold transition-colors disabled:opacity-50'

export function Button({
  variant = 'secondary',
  className,
  ...rest
}: ButtonHTMLAttributes<HTMLButtonElement> & { variant?: Variant }) {
  return <button type="button" {...rest} className={cx(btnBase, VARIANT[variant], className)} />
}

export function LinkButton({ variant = 'secondary', className, ...rest }: LinkProps & { variant?: Variant }) {
  return <Link {...rest} className={cx(btnBase, VARIANT[variant], 'no-underline', className)} />
}

export function ExternalLink({ href, children, className }: { href: string; children: ReactNode; className?: string }) {
  return (
    <a
      href={href}
      target="_blank"
      rel="noopener noreferrer"
      className={cx('inline-flex items-baseline gap-0.5 font-medium text-botanical underline decoration-botanical/30 hover:text-forest hover:decoration-forest', className)}
    >
      <span>{children}</span>
      <ArrowUpRight aria-hidden className="size-3.5 shrink-0 self-center" />
      <span className="sr-only"> {tr('(opens in a new tab)')}</span>
    </a>
  )
}

/* ------------------------------------------------------------ badges */

type Tone = 'neutral' | 'green' | 'gold' | 'warn' | 'danger' | 'info' | 'solid'
const TONE: Record<Tone, string> = {
  neutral: 'bg-ivory-deep text-subtle border-line',
  green: 'bg-botanical-tint text-forest border-botanical/20',
  gold: 'bg-gold-tint text-gold-ink border-gold/60',
  warn: 'bg-warn-tint text-warn border-warn/20',
  danger: 'bg-danger-tint text-danger border-danger/20',
  info: 'bg-info-tint text-info border-info/20',
  solid: 'bg-forest text-white border-forest',
}

export function Badge({ tone = 'neutral', children, title, className }: { tone?: Tone; children: ReactNode; title?: string; className?: string }) {
  return (
    <span
      title={title}
      className={cx('inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-xs font-medium whitespace-nowrap', TONE[tone], className)}
    >
      {typeof children === 'string' ? trd(children) : children}
    </span>
  )
}

const EVIDENCE_TONE: Record<EvidenceLevel, Tone> = {
  traditional: 'gold',
  in_vitro: 'neutral',
  animal: 'info',
  case_report: 'warn',
  clinical_trial: 'green',
  systematic_review: 'solid',
  narrative_review: 'neutral',
}
/** Evidence category, never colour alone: the label is always written out. */
export function EvidenceBadge({ level }: { level: EvidenceLevel }) {
  return (
    <Badge tone={EVIDENCE_TONE[level]} title={EVIDENCE_HELP[level]}>
      {EVIDENCE_LABEL[level]}
    </Badge>
  )
}

export function VerificationBadge({ status }: { status: VerificationStatus }) {
  const Icon = status === 'source_verified' ? CheckCircle2 : status === 'citation_verified' ? Info : CircleDashed
  const tone: Tone = status === 'source_verified' ? 'green' : status === 'citation_verified' ? 'neutral' : 'warn'
  return (
    <Badge tone={tone} title={VERIFICATION_HELP[status]}>
      <Icon aria-hidden className="size-3" />
      {VERIFICATION_LABEL[status]}
    </Badge>
  )
}

export function OriginBadge({ status }: { status: OriginStatus }) {
  const tone: Tone = status === 'native' || status === 'endemic' ? 'green' : status === 'uncertain' ? 'warn' : 'info'
  return <Badge tone={tone}>{ORIGIN_LABEL[status]}</Badge>
}

export function StatusBadge({ status }: { status: RecordStatus }) {
  const tone: Tone = status === 'published' ? 'green' : status === 'in_review' ? 'gold' : status === 'archived' ? 'neutral' : 'info'
  return <Badge tone={tone}>{STATUS_LABEL[status]}</Badge>
}

/** The one way missing scientific information is shown anywhere in the interface. */
export function NotEstablished({ label = NOT_ESTABLISHED }: { label?: string }) {
  return (
    <span className="inline-flex items-center gap-1 rounded-md border border-dashed border-muted/50 px-1.5 py-0.5 text-xs text-subtle italic">
      <CircleDashed aria-hidden className="size-3" />
      {label}
    </span>
  )
}

export function Value({ children }: { children: ReactNode }) {
  return children === null || children === undefined || children === '' ? <NotEstablished /> : <>{children}</>
}

export function Latin({ children, author }: { children: ReactNode; author?: string | null }) {
  return (
    <span>
      <i className="latin">{children}</i>
      {author && <span className="ml-[0.35em] text-[0.7em] font-normal text-subtle not-italic">{author}</span>}
    </span>
  )
}

export function Formula({ value }: { value: string | null }) {
  if (!value) return <NotEstablished />
  return (
    <span className="font-mono text-[0.92em] tracking-tight" aria-label={tr('Molecular formula {0}', value)}>
      {formulaParts(value).map((p, i) => (p.sub ? <sub key={i}>{p.text}</sub> : <span key={i}>{p.text}</span>))}
    </span>
  )
}

/* ------------------------------------------------------------ states */

export function Skeleton({ className }: { className?: string }) {
  return <div aria-hidden className={cx('skeleton', className)} />
}

export function SkeletonCards({ count = 6 }: { count?: number }) {
  return (
    <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3" role="status" aria-label={tr('Loading')}>
      {Array.from({ length: count }, (_, i) => (
        <Card key={i}>
          <Skeleton className="mb-4 h-32 w-full" />
          <Skeleton className="mb-2 h-5 w-2/3" />
          <Skeleton className="mb-4 h-4 w-1/2" />
          <Skeleton className="h-4 w-full" />
        </Card>
      ))}
    </div>
  )
}

export function EmptyState({ title, children, action }: { title: string; children?: ReactNode; action?: ReactNode }) {
  return (
    <div className="rounded-card border border-dashed border-line bg-white/60 px-6 py-10 text-center">
      <div className="mx-auto mb-3 flex size-10 items-center justify-center rounded-full bg-ivory-deep text-botanical">
        <Search aria-hidden className="size-5" />
      </div>
      <p className="font-display font-semibold text-forest">{title}</p>
      {children && <p className="mx-auto mt-1 max-w-md text-sm text-subtle">{children}</p>}
      {action && <div className="mt-4 flex justify-center">{action}</div>}
    </div>
  )
}

export function ErrorState({ title = tr('Something went wrong'), message, onRetry }: { title?: string; message: string; onRetry?: () => void }) {
  return (
    <div role="alert" className="rounded-card border border-danger/25 bg-danger-tint px-5 py-4">
      <div className="flex items-start gap-3">
        <AlertTriangle aria-hidden className="mt-0.5 size-5 shrink-0 text-danger" />
        <div className="min-w-0 flex-1">
          <p className="font-semibold text-danger">{title}</p>
          <p className="mt-0.5 text-sm text-ink">{message}</p>
          {onRetry && (
            <Button className="mt-3" onClick={onRetry}>
              {tr('Try again')}
            </Button>
          )}
        </div>
      </div>
    </div>
  )
}

export function Notice({ tone = 'info', title, children }: { tone?: 'info' | 'warn' | 'gold'; title?: string; children: ReactNode }) {
  const style = tone === 'warn' ? 'border-warn/25 bg-warn-tint' : tone === 'gold' ? 'border-gold bg-gold-tint' : 'border-info/20 bg-info-tint'
  const Icon = tone === 'warn' ? AlertTriangle : Info
  return (
    <div className={cx('flex items-start gap-3 rounded-xl border px-4 py-3 text-sm', style)}>
      <Icon aria-hidden className={cx('mt-0.5 size-4 shrink-0', tone === 'warn' ? 'text-warn' : tone === 'gold' ? 'text-gold-ink' : 'text-info')} />
      <div className="min-w-0">
        {title && <p className="font-semibold text-ink">{title}</p>}
        <div className="text-ink/90">{children}</div>
      </div>
    </div>
  )
}

/* -------------------------------------------------------------- tabs */

export interface TabDef {
  id: string
  label: string
  count?: number
}

/** Accessible tab list (roving tabindex, arrow keys, Home/End). */
export function Tabs({ tabs, active, onChange, label }: { tabs: TabDef[]; active: string; onChange: (id: string) => void; label: string }) {
  const refs = useRef<Record<string, HTMLButtonElement | null>>({})
  const onKey = (e: KeyboardEvent<HTMLDivElement>) => {
    // Start from the focused tab: the URL-driven `active` value can lag one frame behind a click.
    const focused = (e.target as HTMLElement).id.replace(/^tab-/, '')
    const i = Math.max(0, tabs.findIndex((t) => t.id === (tabs.some((t) => t.id === focused) ? focused : active)))
    let next = i
    if (e.key === 'ArrowRight') next = (i + 1) % tabs.length
    else if (e.key === 'ArrowLeft') next = (i - 1 + tabs.length) % tabs.length
    else if (e.key === 'Home') next = 0
    else if (e.key === 'End') next = tabs.length - 1
    else return
    e.preventDefault()
    onChange(tabs[next].id)
    refs.current[tabs[next].id]?.focus()
  }
  return (
    <div className="-mx-4 overflow-x-auto px-4 sm:mx-0 sm:px-0" style={{ scrollbarWidth: 'none' }}>
      <div role="tablist" aria-label={label} onKeyDown={onKey} className="flex min-w-max gap-0.5 border-b border-line">
        {tabs.map((t) => {
          const selected = t.id === active
          return (
            <button
              key={t.id}
              ref={(el) => {
                refs.current[t.id] = el
              }}
              role="tab"
              type="button"
              id={`tab-${t.id}`}
              aria-selected={selected}
              aria-controls={`panel-${t.id}`}
              tabIndex={selected ? 0 : -1}
              onClick={() => onChange(t.id)}
              className={cx(
                '-mb-px flex min-h-11 items-center gap-1.5 border-b-2 px-2.5 text-[0.84rem] font-semibold whitespace-nowrap transition-colors xl:px-3 xl:text-sm',
                selected ? 'border-forest text-forest' : 'border-transparent text-subtle hover:border-gold hover:text-forest',
              )}
            >
              {t.label}
              {typeof t.count === 'number' && (
                <span className={cx('rounded-full px-1.5 text-[0.7rem] font-semibold', selected ? 'bg-forest text-white' : 'bg-ivory-deep text-subtle')}>
                  {t.count}
                </span>
              )}
            </button>
          )
        })}
      </div>
    </div>
  )
}

export function TabPanel({ id, active, children }: { id: string; active: string; children: ReactNode }) {
  if (id !== active) return null
  return (
    <div role="tabpanel" id={`panel-${id}`} aria-labelledby={`tab-${id}`} tabIndex={0} className="animate-fade-in pt-6 focus-visible:outline-none">
      {children}
    </div>
  )
}

/* ------------------------------------------------------------- forms */

export function SearchInput({
  value,
  onChange,
  placeholder,
  label,
  className,
}: {
  value: string
  onChange: (v: string) => void
  placeholder: string
  label: string
  className?: string
}) {
  return (
    <div className={cx('relative', className)}>
      <Search aria-hidden className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted" />
      <input
        type="search"
        aria-label={label}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        placeholder={placeholder}
        className="input pr-9 pl-9"
      />
      {value && (
        <button
          type="button"
          aria-label={tr('Clear search')}
          onClick={() => onChange('')}
          className="absolute top-1/2 right-1.5 flex size-7 -translate-y-1/2 items-center justify-center rounded-md text-muted hover:bg-ivory-deep hover:text-forest"
        >
          <X aria-hidden className="size-4" />
        </button>
      )}
    </div>
  )
}

export function SelectFilter({
  label,
  value,
  onChange,
  options,
  allLabel = tr('All'),
}: {
  label: string
  value: string
  onChange: (v: string) => void
  options: { value: string; label: string }[]
  allLabel?: string
}) {
  const id = useId()
  return (
    <div className="min-w-0">
      <label htmlFor={id} className="mb-1 block text-xs font-semibold text-subtle">
        {label}
      </label>
      <select id={id} value={value} onChange={(e) => onChange(e.target.value)} className="input pr-8">
        <option value="">{allLabel}</option>
        {options.map((o) => (
          <option key={o.value} value={o.value}>
            {trd(o.label)}
          </option>
        ))}
      </select>
    </div>
  )
}

/**
 * Filters for a list. On a phone only the first control (the search) is shown until the
 * reader asks for the rest, so the results stay within reach.
 */
export function FilterBar({ children, activeCount, onReset }: { children: ReactNode; activeCount: number; onReset: () => void }) {
  const [open, setOpen] = useState(false)
  return (
    <Card className="mb-5" padded={false}>
      <div className={cx('grid gap-3 p-4 sm:grid-cols-2 lg:grid-cols-4 xl:grid-cols-6', !open && 'max-sm:[&>*:not(:first-child)]:hidden')}>{children}</div>
      <button
        type="button"
        aria-expanded={open}
        onClick={() => setOpen((v) => !v)}
        className="flex min-h-11 w-full items-center justify-center gap-1.5 border-t border-line px-4 text-sm font-semibold text-botanical sm:hidden"
      >
        <SlidersHorizontal aria-hidden className="size-4" /> {open ? tr('Hide filters') : tr('More filters')}
      </button>
      {activeCount > 0 && (
        <div className="flex items-center justify-between border-t border-line px-4 py-2 text-sm">
          <span className="text-subtle">
            {trn('{0} filter{1} active', activeCount, activeCount === 1 ? '' : 's')}
          </span>
          <Button variant="ghost" className="min-h-8 px-2 py-1" onClick={onReset}>
            <X aria-hidden className="size-4" /> {tr('Clear filters')}
          </Button>
        </div>
      )}
    </Card>
  )
}

/* ------------------------------------------------------------- toast */

interface Toast {
  id: number
  tone: 'success' | 'error'
  message: string
}
const ToastCtx = createContext<{ success(m: string): void; error(m: string): void } | null>(null)

export function ToastProvider({ children }: { children: ReactNode }) {
  const [toasts, setToasts] = useState<Toast[]>([])
  const push = useCallback((tone: Toast['tone'], message: string) => {
    const id = Date.now() + Math.random()
    setToasts((t) => [...t, { id, tone, message }])
    setTimeout(() => setToasts((t) => t.filter((x) => x.id !== id)), tone === 'error' ? 7000 : 4000)
  }, [])
  const api = useMemo(() => ({ success: (m: string) => push('success', m), error: (m: string) => push('error', m) }), [push])
  return (
    <ToastCtx.Provider value={api}>
      {children}
      <div aria-live="polite" className="pointer-events-none fixed inset-x-0 bottom-20 z-[1200] flex flex-col items-center gap-2 px-4 lg:bottom-6">
        {toasts.map((t) => (
          <div
            key={t.id}
            role={t.tone === 'error' ? 'alert' : 'status'}
            className={cx(
              'pointer-events-auto flex max-w-md animate-fade-in items-start gap-2 rounded-xl border px-4 py-3 text-sm shadow-pop',
              t.tone === 'success' ? 'border-botanical/30 bg-white text-ink' : 'border-danger/30 bg-danger-tint text-ink',
            )}
          >
            {t.tone === 'success' ? (
              <CheckCircle2 aria-hidden className="mt-0.5 size-4 shrink-0 text-botanical" />
            ) : (
              <AlertTriangle aria-hidden className="mt-0.5 size-4 shrink-0 text-danger" />
            )}
            <span>{t.message}</span>
          </div>
        ))}
      </div>
    </ToastCtx.Provider>
  )
}

export function useToast() {
  const ctx = useContext(ToastCtx)
  if (!ctx) throw new Error('useToast must be used inside <ToastProvider>')
  return ctx
}

/* ------------------------------------------------------------- modal */

export function Modal({ title, onClose, children, wide }: { title: string; onClose: () => void; children: ReactNode; wide?: boolean }) {
  const ref = useRef<HTMLDivElement>(null)
  const titleId = useId()
  useEffect(() => {
    const previous = document.activeElement as HTMLElement | null
    ref.current?.focus()
    const onKey = (e: globalThis.KeyboardEvent) => e.key === 'Escape' && onClose()
    document.addEventListener('keydown', onKey)
    document.body.style.overflow = 'hidden'
    return () => {
      document.removeEventListener('keydown', onKey)
      document.body.style.overflow = ''
      previous?.focus()
    }
  }, [onClose])
  return (
    <div className="fixed inset-0 z-[1100] flex items-end justify-center bg-forest-deep/45 backdrop-blur-[2px] sm:items-center sm:p-6" onMouseDown={(e) => e.target === e.currentTarget && onClose()}>
      <div
        ref={ref}
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        tabIndex={-1}
        className={cx(
          'flex max-h-[92dvh] w-full animate-fade-in flex-col rounded-t-2xl bg-white shadow-pop focus-visible:outline-none sm:rounded-2xl',
          wide ? 'sm:max-w-3xl' : 'sm:max-w-lg',
        )}
      >
        <div className="flex items-center justify-between gap-4 border-b border-line px-5 py-4">
          <h2 id={titleId} className="text-lg font-semibold">
            {title}
          </h2>
          <button type="button" aria-label={tr('Close')} onClick={onClose} className="flex size-9 items-center justify-center rounded-lg text-subtle hover:bg-ivory-deep hover:text-forest">
            <X aria-hidden className="size-5" />
          </button>
        </div>
        <div className="overflow-y-auto px-5 py-5">{children}</div>
      </div>
    </div>
  )
}

/* ------------------------------------------------------------ misc */

export function Stat({ label, value, hint }: { label: string; value: ReactNode; hint?: string }) {
  return (
    <div className="min-w-0">
      <p className="font-display text-2xl font-bold text-forest tabular-nums">{value}</p>
      <p className="text-sm font-medium text-ink">{label}</p>
      {hint && <p className="text-xs text-subtle">{hint}</p>}
    </div>
  )
}

export function DefinitionList({ items }: { items: { term: string; value: ReactNode }[] }) {
  return (
    <dl className="grid grid-cols-1 gap-x-6 gap-y-3 sm:grid-cols-[minmax(9rem,auto)_1fr]">
      {items.map((it) => (
        <div key={it.term} className="contents">
          <dt className="text-sm font-medium text-subtle">{it.term}</dt>
          <dd className="-mt-2 text-sm text-ink sm:mt-0">{it.value}</dd>
        </div>
      ))}
    </dl>
  )
}

export function Loading({ label = tr('Loading') }: { label?: string }) {
  return (
    <div role="status" className="flex items-center gap-2 py-6 text-sm text-subtle">
      <span className="size-4 animate-spin rounded-full border-2 border-botanical/30 border-t-botanical" />
      {label}…
    </div>
  )
}
