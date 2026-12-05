import { Bell, ChevronsLeft, ChevronsRight, Globe, Info, LogIn, LogOut, Menu, Settings2, ShieldCheck, UserRound, X } from 'lucide-react'
import { Suspense, useEffect, useMemo, useState } from 'react'
import { Link, NavLink, Outlet, useLocation } from 'react-router'
import { BRAND } from '../../config/brand'
import { canCurate, useAuth } from '../../lib/auth'
import { useData } from '../../lib/data'
import { useDismiss, useLocalStorage } from '../../lib/hooks'
import { formatDate } from '../../lib/labels'
import { TABLE_NAMES, type AnyRecord } from '../../lib/types'
import { Badge, Loading, cx } from '../ui'
import { GlobalSearch } from './GlobalSearch'
import { MOBILE_PRIMARY, NAV } from './nav'
import { LANGS, getLang, setLang, tr, trn } from '../../lib/i18n'

function Logo({ collapsed }: { collapsed?: boolean }) {
  return (
    <Link to="/" className="flex items-center gap-2.5 no-underline" aria-label={tr('{0} home', BRAND.name)}>
      <span className="flex size-9 shrink-0 items-center justify-center rounded-xl bg-ivory/10 ring-1 ring-gold/40">
        <svg viewBox="0 0 64 64" className="size-6" aria-hidden>
          <path d="M32 52V27" stroke="#D8C99E" strokeWidth="3.5" strokeLinecap="round" />
          <path d="M32 35c-11 0-16-7-16-16 11 0 16 7 16 16Z" fill="#F5F4EC" />
          <path d="M32 27c0-9 5-14 15-14 0 9-5 14-15 14Z" fill="#D8C99E" />
        </svg>
      </span>
      {!collapsed && (
        <span className="min-w-0 leading-tight">
          <span className="block font-display text-[1.05rem] font-bold tracking-tight text-white">{BRAND.name}</span>
          <span className="block truncate text-[0.68rem] font-medium tracking-wide text-gold/90 uppercase">{tr('Phytopharmacology')}</span>
        </span>
      )}
    </Link>
  )
}

function SideLink({ to, label, icon: Icon, collapsed, end }: { to: string; label: string; icon: typeof Info; collapsed: boolean; end?: boolean }) {
  return (
    <NavLink
      to={to}
      end={end}
      title={collapsed ? label : undefined}
      className={({ isActive }) =>
        cx(
          'group relative flex min-h-10 items-center gap-3 rounded-lg px-3 text-sm font-medium no-underline transition-colors',
          collapsed && 'justify-center px-0',
          isActive ? 'bg-white/10 text-white' : 'text-ivory/75 hover:bg-white/5 hover:text-white',
        )
      }
    >
      {({ isActive }) => (
        <>
          {isActive && <span aria-hidden className="absolute top-2 bottom-2 left-0 w-0.5 rounded-full bg-gold" />}
          <Icon aria-hidden className={cx('size-[1.1rem] shrink-0', isActive ? 'text-gold' : 'text-ivory/60 group-hover:text-gold')} />
          {!collapsed && <span className="truncate">{label}</span>}
          {collapsed && <span className="sr-only">{label}</span>}
        </>
      )}
    </NavLink>
  )
}

function Sidebar({ collapsed, onToggle }: { collapsed: boolean; onToggle: () => void }) {
  const { user } = useAuth()
  return (
    <aside
      className={cx(
        'sticky top-0 hidden h-dvh shrink-0 flex-col bg-forest transition-[width] duration-200 lg:flex',
        collapsed ? 'w-[4.5rem]' : 'w-64',
      )}
    >
      <div className={cx('flex h-16 items-center border-b border-white/10', collapsed ? 'justify-center px-2' : 'px-4')}>
        <Logo collapsed={collapsed} />
      </div>
      <nav aria-label={tr('Primary')} className="flex-1 space-y-0.5 overflow-y-auto px-2.5 py-4">
        {!collapsed && <p className="px-3 pb-2 text-[0.68rem] font-semibold tracking-[0.14em] text-ivory/45 uppercase">{tr('From plant to medicine')}</p>}
        {NAV.filter((n) => n.group === 'main').map((n) => (
          <SideLink key={n.to} to={n.to} label={n.label} icon={n.icon} collapsed={collapsed} end={n.to === '/'} />
        ))}
        {!collapsed ? (
          <p className="px-3 pt-5 pb-2 text-[0.68rem] font-semibold tracking-[0.14em] text-ivory/45 uppercase">{tr('More sections')}</p>
        ) : (
          <div aria-hidden className="mx-3 my-3 border-t border-white/10" />
        )}
        {NAV.filter((n) => n.group === 'more').map((n) => (
          <SideLink key={n.to} to={n.to} label={n.label} icon={n.icon} collapsed={collapsed} />
        ))}
      </nav>
      {/* Administration and account settings are kept apart from the research navigation. */}
      <nav aria-label={tr('Administration and account')} className="space-y-0.5 border-t border-white/10 px-2.5 py-3">
        {canCurate(user) && <SideLink to="/admin" label={tr('Curation & Admin')} icon={ShieldCheck} collapsed={collapsed} />}
        <SideLink to="/about" label={tr('Methodology & Sources')} icon={Info} collapsed={collapsed} />
        <SideLink to="/account" label={tr('Account')} icon={Settings2} collapsed={collapsed} />
        <button
          type="button"
          onClick={onToggle}
          aria-label={collapsed ? tr('Expand sidebar') : tr('Collapse sidebar')}
          aria-expanded={!collapsed}
          className={cx(
            'flex min-h-10 w-full items-center gap-3 rounded-lg px-3 text-sm font-medium text-ivory/60 hover:bg-white/5 hover:text-white',
            collapsed && 'justify-center px-0',
          )}
        >
          {collapsed ? <ChevronsRight aria-hidden className="size-[1.1rem]" /> : <ChevronsLeft aria-hidden className="size-[1.1rem]" />}
          {!collapsed && <span>{tr('Collapse')}</span>}
        </button>
      </nav>
    </aside>
  )
}

/** Two interface languages: the top-bar button switches to the other one. */
function LanguageSwitch() {
  const other = LANGS.find((l) => l.id !== getLang()) ?? LANGS[0]
  return (
    <button
      type="button"
      onClick={() => setLang(other.id)}
      lang={other.id}
      aria-label={tr('Switch language to {0}', other.name)}
      title={other.name}
      className="flex h-10 min-w-10 items-center justify-center gap-1 rounded-lg px-2 text-xs font-bold tracking-wide text-forest hover:bg-botanical-tint/60"
    >
      <Globe aria-hidden className="size-4" />
      {other.short}
    </button>
  )
}

/** Full language choice, shown in the mobile menu. */
function LanguageChoice() {
  const lang = getLang()
  return (
    <div role="group" aria-label={tr('Interface language')} className="mb-4 flex items-center gap-2 rounded-xl bg-white/5 p-1.5">
      <Globe aria-hidden className="ml-2 size-5 shrink-0 text-gold" />
      {LANGS.map((l) => (
        <button
          key={l.id}
          type="button"
          lang={l.id}
          aria-pressed={l.id === lang}
          onClick={() => l.id !== lang && setLang(l.id)}
          className={cx('min-h-11 flex-1 rounded-lg text-sm font-semibold', l.id === lang ? 'bg-ivory text-forest' : 'text-ivory/80 hover:bg-white/10')}
        >
          {l.name}
        </button>
      ))}
    </div>
  )
}

interface NoticeItem {
  key: string
  title: string
  detail: string
  to: string
}

/** Notifications are derived from real records: nothing is shown that the database does not contain. */
function useNotifications(): NoticeItem[] {
  const { all, data } = useData()
  const { user } = useAuth()
  return useMemo(() => {
    const items: NoticeItem[] = []
    if (canCurate(user)) {
      const waiting = TABLE_NAMES.flatMap((t) => (all[t] as AnyRecord[]).filter((r) => r.status === 'in_review'))
      if (waiting.length)
        items.push({ key: 'review', title: tr('{0} record{1} awaiting review', waiting.length, waiting.length === 1 ? '' : 's'), detail: tr('Open the curation queue'), to: '/admin?view=review' })
    }
    const unverified = data.compounds.filter((c) => c.verification_status === 'unverified').length
    if (unverified)
      items.push({ key: 'unverified', title: tr('{0} compound records await identifier verification', unverified), detail: tr('Identifiers are compared with PubChem on each profile'), to: '/compounds' })
    const uncertain = data.plants.filter((p) => p.origin_status === 'uncertain')
    for (const p of uncertain)
      items.push({ key: `origin-${p.id}`, title: tr('Origin status uncertain: {0}', p.latin_name), detail: tr('Needs a botanical source for Uzbekistan'), to: `/plants/${p.id}?tab=distribution` })
    const latest = [...data.sources].filter((s) => s.last_reviewed).sort((a, b) => (b.last_reviewed ?? '').localeCompare(a.last_reviewed ?? ''))[0]
    if (latest) items.push({ key: 'reviewed', title: tr('Latest data review'), detail: tr('References last reviewed {0}', formatDate(latest.last_reviewed)), to: '/about' })
    return items
  }, [all, data, user])
}

function Notifications() {
  const [open, setOpen] = useState(false)
  const ref = useDismiss(open, () => setOpen(false))
  const items = useNotifications()
  return (
    <div ref={ref} className="relative">
      <button
        type="button"
        aria-label={tr('Notifications ({0})', items.length)}
        aria-haspopup="true"
        aria-expanded={open}
        onClick={() => setOpen((o) => !o)}
        className="relative flex size-10 items-center justify-center rounded-lg text-forest hover:bg-botanical-tint/60"
      >
        <Bell aria-hidden className="size-5" />
        {items.length > 0 && <span aria-hidden className="absolute top-2 right-2 size-2 rounded-full bg-gold-ink ring-2 ring-ivory" />}
      </button>
      {open && (
        <div className="absolute right-0 z-50 mt-2 w-[min(22rem,calc(100vw-2rem))] animate-fade-in overflow-hidden rounded-xl border border-line bg-white shadow-pop">
          <p className="border-b border-line px-4 py-3 font-display text-sm font-semibold text-forest">{tr('Data notices')}</p>
          {items.length === 0 ? (
            <p className="px-4 py-5 text-sm text-subtle">{tr('No notices. Everything published has been reviewed.')}</p>
          ) : (
            <ul className="max-h-80 overflow-y-auto">
              {items.map((n) => (
                <li key={n.key} className="border-b border-line last:border-0">
                  <Link to={n.to} onClick={() => setOpen(false)} className="block px-4 py-3 no-underline hover:bg-ivory">
                    <span className="block text-sm font-medium text-ink">{n.title}</span>
                    <span className="block text-xs text-subtle">{n.detail}</span>
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </div>
      )}
    </div>
  )
}

function UserMenu() {
  const { user, signOut, mode } = useAuth()
  const [open, setOpen] = useState(false)
  const ref = useDismiss(open, () => setOpen(false))
  const location = useLocation()
  const here = location.pathname + location.search
  if (!user)
    return (
      <Link to={location.pathname === '/login' || here === '/' ? '/login' : `/login?next=${encodeURIComponent(here)}`} aria-label={tr('Sign in')} className="inline-flex min-h-10 items-center gap-2 rounded-lg bg-forest px-3.5 text-sm font-semibold text-white no-underline hover:bg-forest-soft">
        <LogIn aria-hidden className="size-4" />
        <span className="hidden sm:inline">{tr('Sign in')}</span>
      </Link>
    )
  return (
    <div ref={ref} className="relative">
      <button
        type="button"
        aria-haspopup="menu"
        aria-expanded={open}
        aria-label={tr('Account menu')}
        onClick={() => setOpen((o) => !o)}
        className="flex min-h-10 items-center gap-2 rounded-lg px-1.5 hover:bg-botanical-tint/60"
      >
        <span className="flex size-8 items-center justify-center rounded-full bg-forest text-xs font-bold text-white uppercase">{user.email.slice(0, 2)}</span>
        <span className="hidden max-w-32 truncate text-sm font-medium text-ink md:block">{user.email}</span>
      </button>
      {open && (
        <div role="menu" className="absolute right-0 z-50 mt-2 w-64 animate-fade-in overflow-hidden rounded-xl border border-line bg-white py-1 shadow-pop">
          <div className="border-b border-line px-4 py-3">
            <p className="truncate text-sm font-semibold text-ink">{user.email}</p>
            <div className="mt-1 flex gap-1.5">
              <Badge tone="green">{user.role}</Badge>
              {mode === 'demo' && <Badge tone="gold">{tr('Demo account')}</Badge>}
            </div>
          </div>
          <Link role="menuitem" to="/account" onClick={() => setOpen(false)} className="flex items-center gap-2 px-4 py-2.5 text-sm text-ink no-underline hover:bg-ivory">
            <UserRound aria-hidden className="size-4 text-botanical" /> {tr('Account settings')}
          </Link>
          {canCurate(user) && (
            <Link role="menuitem" to="/admin" onClick={() => setOpen(false)} className="flex items-center gap-2 px-4 py-2.5 text-sm text-ink no-underline hover:bg-ivory">
              <ShieldCheck aria-hidden className="size-4 text-botanical" /> {tr('Curation & admin')}
            </Link>
          )}
          <button
            role="menuitem"
            type="button"
            onClick={() => {
              setOpen(false)
              void signOut()
            }}
            className="flex w-full items-center gap-2 px-4 py-2.5 text-left text-sm text-ink hover:bg-ivory"
          >
            <LogOut aria-hidden className="size-4 text-botanical" /> {tr('Sign out')}
          </button>
        </div>
      )}
    </div>
  )
}

function MobileMenu({ onClose }: { onClose: () => void }) {
  const { user } = useAuth()
  const extra = [
    ...(canCurate(user) ? [{ to: '/admin', label: tr('Curation & Admin'), icon: ShieldCheck }] : []),
    { to: '/about', label: tr('Methodology & Sources'), icon: Info },
    { to: '/account', label: tr('Account'), icon: Settings2 },
  ]
  return (
    <div className="fixed inset-0 z-[1000] flex flex-col bg-forest lg:hidden" role="dialog" aria-modal="true" aria-label={tr('All sections')}>
      <div className="flex h-14 items-center justify-between px-4">
        <Logo />
        <button type="button" aria-label={tr('Close menu')} onClick={onClose} className="flex size-11 items-center justify-center rounded-lg text-ivory hover:bg-white/10">
          <X aria-hidden className="size-6" />
        </button>
      </div>
      <nav aria-label={tr('All sections')} className="flex-1 overflow-y-auto px-3 pb-8">
        <LanguageChoice />
        {(['main', 'more'] as const).map((g) => (
          <div key={g}>
            <p className="px-3 pt-4 pb-1.5 text-[0.68rem] font-semibold tracking-[0.14em] text-ivory/45 uppercase">
              {g === 'main' ? tr('From plant to medicine') : tr('More sections')}
            </p>
            <ul className="space-y-1">
              {NAV.filter((n) => n.group === g).map((n) => (
            <li key={n.to}>
              <NavLink
                to={n.to}
                end={n.to === '/'}
                onClick={onClose}
                className={({ isActive }) =>
                  cx('flex min-h-14 items-center gap-3 rounded-xl px-3 no-underline', isActive ? 'bg-white/10 text-white' : 'text-ivory/85')
                }
              >
                <n.icon aria-hidden className="size-5 text-gold" />
                <span>
                  <span className="block text-[0.95rem] font-semibold">{n.label}</span>
                  <span className="block text-xs text-ivory/60">{n.description}</span>
                </span>
              </NavLink>
            </li>
              ))}
            </ul>
          </div>
        ))}
        <div className="my-4 border-t border-white/10" />
        <ul className="space-y-1">
          {extra.map((n) => (
            <li key={n.to}>
              <NavLink to={n.to} onClick={onClose} className="flex min-h-12 items-center gap-3 rounded-xl px-3 text-[0.95rem] font-medium text-ivory/85 no-underline">
                <n.icon aria-hidden className="size-5 text-ivory/60" /> {n.label}
              </NavLink>
            </li>
          ))}
        </ul>
      </nav>
    </div>
  )
}

function BottomNav({ onMore, moreActive }: { onMore: () => void; moreActive: boolean }) {
  const primary = NAV.filter((n) => MOBILE_PRIMARY.includes(n.to))
  const item = 'flex min-h-14 flex-1 flex-col items-center justify-center gap-0.5 text-[0.68rem] font-semibold no-underline'
  return (
    <nav
      aria-label={tr('Primary (mobile)')}
      className="fixed inset-x-0 bottom-0 z-[900] flex border-t border-line bg-white/95 backdrop-blur lg:hidden"
      style={{ paddingBottom: 'env(safe-area-inset-bottom)' }}
    >
      {primary.map((n) => (
        <NavLink key={n.to} to={n.to} end={n.to === '/'} className={({ isActive }) => cx(item, isActive ? 'text-forest' : 'text-muted')}>
          {({ isActive }) => (
            <>
              <span className={cx('flex h-7 w-12 items-center justify-center rounded-full transition-colors', isActive && 'bg-botanical-tint')}>
                <n.icon aria-hidden className="size-5" />
              </span>
              {n.short}
            </>
          )}
        </NavLink>
      ))}
      <button type="button" onClick={onMore} aria-haspopup="dialog" className={cx(item, moreActive ? 'text-forest' : 'text-muted')}>
        <span className={cx('flex h-7 w-12 items-center justify-center rounded-full', moreActive && 'bg-botanical-tint')}>
          <Menu aria-hidden className="size-5" />
        </span>
        {tr('More')}
      </button>
    </nav>
  )
}

export function AppShell() {
  const [collapsed, setCollapsed] = useLocalStorage('dinupharm.sidebar.collapsed', false)
  const [menuOpen, setMenuOpen] = useState(false)
  const location = useLocation()
  const { mode } = useAuth()

  useEffect(() => {
    setMenuOpen(false)
    if (!location.hash) window.scrollTo({ top: 0 })
  }, [location.pathname, location.hash])

  const moreActive = !MOBILE_PRIMARY.some((p) => (p === '/' ? location.pathname === '/' : location.pathname.startsWith(p)))

  return (
    <div className="flex min-h-dvh">
      <a href="#main" className="sr-only focus:not-sr-only focus:fixed focus:top-3 focus:left-3 focus:z-[2000] focus:rounded-lg focus:bg-forest focus:px-4 focus:py-2 focus:text-white">
        {tr('Skip to content')}
      </a>
      <Sidebar collapsed={collapsed} onToggle={() => setCollapsed(!collapsed)} />
      <div className="flex min-w-0 flex-1 flex-col">
        <header className="sticky top-0 z-[800] border-b border-line bg-ivory/90 backdrop-blur">
          <div className="mx-auto flex h-14 max-w-[88rem] items-center gap-3 px-4 sm:px-6 lg:h-16 lg:px-8">
            <Link to="/" className="flex items-center gap-2 no-underline lg:hidden" aria-label={tr('{0} home', BRAND.name)}>
              <span className="flex size-8 items-center justify-center rounded-lg bg-forest">
                <svg viewBox="0 0 64 64" className="size-5" aria-hidden>
                  <path d="M32 52V27" stroke="#D8C99E" strokeWidth="3.5" strokeLinecap="round" />
                  <path d="M32 35c-11 0-16-7-16-16 11 0 16 7 16 16Z" fill="#F5F4EC" />
                  <path d="M32 27c0-9 5-14 15-14 0 9-5 14-15 14Z" fill="#D8C99E" />
                </svg>
              </span>
              <span className="hidden font-display font-bold text-forest min-[400px]:block">{BRAND.name}</span>
            </Link>
            <div className="min-w-0 flex-1 lg:max-w-xl">
              <GlobalSearch />
            </div>
            <div className="ml-auto flex items-center gap-1">
              {mode === 'demo' && (
                <Link to="/about#demo" className="hidden no-underline md:block" title={tr('Running on built-in curated data. Edits stay in this browser.')}>
                  <Badge tone="gold">{tr('Demo data')}</Badge>
                </Link>
              )}
              <LanguageSwitch />
              <Notifications />
              <UserMenu />
            </div>
          </div>
        </header>
        <main id="main" tabIndex={-1} className="mx-auto w-full max-w-[88rem] flex-1 px-4 pt-6 pb-28 focus-visible:outline-none sm:px-6 lg:px-8 lg:pt-8 lg:pb-14">
          <Suspense fallback={<Loading label={tr('Loading page')} />}>
            <div key={location.pathname} className="animate-fade-in">
              <Outlet />
            </div>
          </Suspense>
        </main>
        <footer className="hidden border-t border-line px-8 py-5 text-xs text-subtle lg:block">
          <div className="mx-auto flex max-w-[88rem] flex-wrap items-center justify-between gap-2">
            <p>
              {trn('{0} is a research reference. It is not medical advice and has not been clinically validated.', BRAND.name)}
            </p>
            <Link to="/about" className="font-medium text-botanical hover:text-forest">
              {tr('Methodology and data sources')}
            </Link>
          </div>
        </footer>
      </div>
      <BottomNav onMore={() => setMenuOpen(true)} moreActive={moreActive} />
      {menuOpen && <MobileMenu onClose={() => setMenuOpen(false)} />}
    </div>
  )
}
