import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react'
import { DEMO_PROFILES, type Actor } from './repo'
import { isSupabaseConfigured, supabase } from './supabase'
import type { Role } from './types'
import { tr } from './i18n'

interface AuthState {
  user: Actor | null
  loading: boolean
  mode: 'supabase' | 'demo'
  signIn(email: string, password: string): Promise<void>
  signUp(email: string, password: string, fullName: string): Promise<{ needsConfirmation: boolean }>
  /** Demo mode only: switch between the three built-in sample accounts. */
  signInDemo(role: Role): void
  signOut(): Promise<void>
}

const Ctx = createContext<AuthState | null>(null)
const LS_DEMO_USER = 'dinupharm.demo.user'

async function loadActor(id: string, email: string): Promise<Actor> {
  // The role always comes from the database, never from client-editable metadata.
  const { data } = await supabase!.from('profiles').select('role').eq('id', id).maybeSingle()
  return { id, email, role: ((data?.role as Role | undefined) ?? 'viewer') }
}

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<Actor | null>(null)
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    if (!isSupabaseConfigured) {
      const role = localStorage.getItem(LS_DEMO_USER) as Role | null
      const p = DEMO_PROFILES.find((d) => d.role === role)
      setUser(p ? { id: p.id, email: p.email, role: p.role } : null)
      setLoading(false)
      return
    }
    let active = true
    const apply = async (session: { user: { id: string; email?: string } } | null) => {
      if (!session) {
        if (active) setUser(null)
      } else {
        const actor = await loadActor(session.user.id, session.user.email ?? '')
        if (active) setUser(actor)
      }
      if (active) setLoading(false)
    }
    supabase!.auth.getSession().then(({ data }) => apply(data.session))
    const { data: sub } = supabase!.auth.onAuthStateChange((_event, session) => {
      // Defer the profile query: Supabase forbids awaiting other calls inside this callback.
      setTimeout(() => void apply(session), 0)
    })
    return () => {
      active = false
      sub.subscription.unsubscribe()
    }
  }, [])

  const signIn = useCallback(async (email: string, password: string) => {
    if (!supabase) throw new Error(tr('Supabase is not configured. Use a demo account instead.'))
    const { error } = await supabase.auth.signInWithPassword({ email, password })
    if (error) throw new Error(error.message)
  }, [])

  const signUp = useCallback(async (email: string, password: string, fullName: string) => {
    if (!supabase) throw new Error(tr('Supabase is not configured. Use a demo account instead.'))
    const { data, error } = await supabase.auth.signUp({ email, password, options: { data: { full_name: fullName } } })
    if (error) throw new Error(error.message)
    return { needsConfirmation: !data.session }
  }, [])

  const signInDemo = useCallback((role: Role) => {
    if (isSupabaseConfigured) return
    const p = DEMO_PROFILES.find((d) => d.role === role)!
    localStorage.setItem(LS_DEMO_USER, role)
    setUser({ id: p.id, email: p.email, role: p.role })
  }, [])

  const signOut = useCallback(async () => {
    if (supabase) await supabase.auth.signOut()
    else localStorage.removeItem(LS_DEMO_USER)
    setUser(null)
  }, [])

  const value = useMemo<AuthState>(
    () => ({ user, loading, mode: isSupabaseConfigured ? 'supabase' : 'demo', signIn, signUp, signInDemo, signOut }),
    [user, loading, signIn, signUp, signInDemo, signOut],
  )
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>
}

export function useAuth(): AuthState {
  const ctx = useContext(Ctx)
  if (!ctx) throw new Error('useAuth must be used inside <AuthProvider>')
  return ctx
}

export const canCurate = (u: Actor | null) => u?.role === 'curator' || u?.role === 'admin'
