import { tr } from '../i18n'

/**
 * Shared helpers for the public scientific APIs DiNuPharm reads from the browser.
 * Every source is queued separately so its documented rate limit is respected,
 * responses are cached for the session, and failures surface as readable errors.
 */
export class ExternalApiError extends Error {
  source: string
  status?: number
  constructor(source: string, message: string, status?: number) {
    super(message)
    this.name = 'ExternalApiError'
    this.source = source
    this.status = status
  }
}

const queues = new Map<string, Promise<unknown>>()
const lastCall = new Map<string, number>()
const cache = new Map<string, Promise<unknown>>()

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms))

interface Options {
  /** Name shown in error messages, e.g. "GBIF". */
  source: string
  /** Minimum milliseconds between two requests to this source. */
  minIntervalMs: number
  as?: 'json' | 'text'
  timeoutMs?: number
  headers?: Record<string, string>
}

async function run(url: string, o: Options): Promise<unknown> {
  const wait = (lastCall.get(o.source) ?? 0) + o.minIntervalMs - Date.now()
  if (wait > 0) await sleep(wait)
  lastCall.set(o.source, Date.now())
  const controller = new AbortController()
  const timer = setTimeout(() => controller.abort(), o.timeoutMs ?? 20000)
  try {
    const res = await fetch(url, { signal: controller.signal, headers: { Accept: o.as === 'text' ? 'text/plain' : 'application/json', ...o.headers } })
    if (res.status === 404) throw new ExternalApiError(o.source, tr('{0} has no record for this request.', o.source), 404)
    if (res.status === 429) throw new ExternalApiError(o.source, tr('{0} is rate-limiting requests. Please try again in a minute.', o.source), 429)
    if (!res.ok) throw new ExternalApiError(o.source, tr('{0} answered with an error (HTTP {1}).', o.source, res.status), res.status)
    return o.as === 'text' ? await res.text() : await res.json()
  } catch (e) {
    if (e instanceof ExternalApiError) throw e
    if (e instanceof DOMException && e.name === 'AbortError')
      throw new ExternalApiError(o.source, tr('{0} did not answer in time.', o.source))
    throw new ExternalApiError(o.source, tr('{0} could not be reached. Check the network connection.', o.source))
  } finally {
    clearTimeout(timer)
  }
}

export function fetchExternal<T = unknown>(url: string, o: Options): Promise<T> {
  const hit = cache.get(url)
  if (hit) return hit as Promise<T>
  const previous = queues.get(o.source) ?? Promise.resolve()
  const next = previous.catch(() => undefined).then(() => run(url, o))
  queues.set(o.source, next)
  cache.set(url, next)
  // Failed requests are not cached, so the user can retry.
  next.catch(() => cache.delete(url))
  return next as Promise<T>
}

/** Optional contact address for the "polite pools" of Crossref and NCBI. Never hard-coded. */
export const CONTACT_EMAIL = (import.meta.env.VITE_CONTACT_EMAIL as string | undefined)?.trim() || null
export const TOOL_NAME = 'dinupharm'
