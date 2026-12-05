import { useEffect, useState, type FormEvent } from 'react'
import { useNavigate, useSearchParams } from 'react-router'
import { Button, Card, Notice, PageHeader, cx, useToast } from '../components/ui'
import { BRAND } from '../config/brand'
import { useAuth } from '../lib/auth'
import type { Role } from '../lib/types'
import { tr, trn } from '../lib/i18n'

const DEMO: { role: Role; title: string; text: string }[] = [
  { role: 'viewer', title: tr('Viewer'), text: tr('Reads published records, like any visitor.') },
  { role: 'curator', title: tr('Curator'), text: tr('Drafts and edits records, submits them for review.') },
  { role: 'admin', title: tr('Administrator'), text: tr('Approves, publishes, archives and manages roles.') },
]

export default function Login() {
  const { user, mode, signIn, signUp, signInDemo } = useAuth()
  const navigate = useNavigate()
  const [params] = useSearchParams()
  const toast = useToast()
  const nextParam = params.get('next') ?? '/'
  const next = nextParam.startsWith('/') && !nextParam.startsWith('//') ? nextParam : '/'
  const [tab, setTab] = useState<'in' | 'up'>('in')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [name, setName] = useState('')
  const [error, setError] = useState<string | null>(null)
  const [info, setInfo] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)

  useEffect(() => {
    if (user) navigate(next, { replace: true })
  }, [user, next, navigate])

  const submit = async (e: FormEvent) => {
    e.preventDefault()
    setError(null)
    setInfo(null)
    if (!/^\S+@\S+\.\S+$/.test(email)) return setError(tr('Enter a valid email address.'))
    if (password.length < 8) return setError(tr('The password must have at least 8 characters.'))
    setBusy(true)
    try {
      if (tab === 'in') {
        await signIn(email, password)
        toast.success(tr('Signed in.'))
      } else {
        const r = await signUp(email, password, name.trim())
        if (r.needsConfirmation) setInfo(tr('Account created. Open the confirmation link sent to your email, then sign in.'))
        else toast.success(tr('Account created. You are signed in as a viewer.'))
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : tr('Sign-in failed.'))
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="mx-auto max-w-xl">
      <PageHeader eyebrow={tr('Account')} title={tr('Sign in to {0}', BRAND.name)} lead={tr('Reading is open to everyone. An account is needed only to curate records.')} />
      {mode === 'demo' ? (
        <Card>
          <Notice tone="gold" title={tr('Demo mode')}>
            {tr('No database is connected, so there are no real accounts. Choose a sample account to explore each role. Nothing leaves this browser.')}
          </Notice>
          <ul className="mt-5 space-y-3">
            {DEMO.map((d) => (
              <li key={d.role}>
                <button
                  type="button"
                  onClick={() => {
                    signInDemo(d.role)
                    toast.success(tr('Signed in as demo {0}.', d.title.toLowerCase()))
                  }}
                  className="flex w-full items-center justify-between gap-4 rounded-xl border border-line bg-white p-4 text-left transition-colors hover:border-botanical hover:bg-botanical-tint/30"
                >
                  <span>
                    <span className="block font-display font-semibold text-forest">{trn('Continue as {0}', d.title.toLowerCase())}</span>
                    <span className="block text-sm text-subtle">{d.text}</span>
                  </span>
                  <span aria-hidden className="text-botanical">
                    →
                  </span>
                </button>
              </li>
            ))}
          </ul>
        </Card>
      ) : (
        <Card>
          <div role="tablist" aria-label={tr('Sign in or create an account')} className="mb-5 grid grid-cols-2 gap-1 rounded-lg bg-ivory-deep p-1">
            {(['in', 'up'] as const).map((t) => (
              <button
                key={t}
                role="tab"
                type="button"
                aria-selected={tab === t}
                onClick={() => {
                  setTab(t)
                  setError(null)
                  setInfo(null)
                }}
                className={cx('min-h-10 rounded-md text-sm font-semibold transition-colors', tab === t ? 'bg-white text-forest shadow-sm' : 'text-subtle hover:text-forest')}
              >
                {t === 'in' ? tr('Sign in') : tr('Create account')}
              </button>
            ))}
          </div>
          <form onSubmit={submit} noValidate className="space-y-4">
            {tab === 'up' && (
              <div>
                <label htmlFor="login-name" className="mb-1 block text-sm font-medium">
                  {tr('Full name')} <span className="font-normal text-muted">{tr('(optional)')}</span>
                </label>
                <input id="login-name" className="input" autoComplete="name" value={name} onChange={(e) => setName(e.target.value)} />
              </div>
            )}
            <div>
              <label htmlFor="login-email" className="mb-1 block text-sm font-medium">
                {tr('Email')}
              </label>
              <input id="login-email" type="email" className="input" autoComplete="email" required value={email} onChange={(e) => setEmail(e.target.value)} />
            </div>
            <div>
              <label htmlFor="login-password" className="mb-1 block text-sm font-medium">
                {tr('Password')}
              </label>
              <input
                id="login-password"
                type="password"
                className="input"
                autoComplete={tab === 'in' ? 'current-password' : 'new-password'}
                required
                minLength={8}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                aria-describedby="login-password-help"
              />
              <p id="login-password-help" className="mt-1 text-xs text-subtle">
                {tr('At least 8 characters.')}
              </p>
            </div>
            {error && (
              <p role="alert" className="rounded-lg border border-danger/25 bg-danger-tint px-3 py-2 text-sm text-danger">
                {error}
              </p>
            )}
            {info && (
              <p role="status" className="rounded-lg border border-botanical/25 bg-botanical-tint px-3 py-2 text-sm text-forest">
                {info}
              </p>
            )}
            <Button type="submit" variant="primary" className="w-full" disabled={busy}>
              {busy ? tr('Please wait…') : tab === 'in' ? tr('Sign in') : tr('Create account')}
            </Button>
          </form>
          <p className="mt-4 text-xs text-subtle">{tr('New accounts start as viewers. An administrator grants curator or administrator rights.')}</p>
        </Card>
      )}
    </div>
  )
}
