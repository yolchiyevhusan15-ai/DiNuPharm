import { Fragment, createElement, type ReactNode } from 'react'
import { CONTENT_UZ } from '../locales/content.uz'
import { UZ } from '../locales/uz'

/**
 * Interface languages. English is the source language: the English sentence is the key,
 * and `src/locales/uz.ts` maps it to Uzbek. A missing translation falls back to English,
 * so a new string never breaks the interface.
 *
 * Only the interface is translated. Curated scientific records (findings, descriptions,
 * reference titles) are shown in the language in which they were curated.
 */
export type Lang = 'en' | 'uz'
export const LANGS: { id: Lang; short: string; name: string }[] = [
  { id: 'uz', short: 'UZ', name: 'Oʻzbekcha' },
  { id: 'en', short: 'EN', name: 'English' },
]

const STORAGE_KEY = 'dinupharm.lang'
const DICT: Record<Lang, Record<string, string>> = { en: {}, uz: UZ }

function detect(): Lang {
  try {
    const stored = localStorage.getItem(STORAGE_KEY)
    if (stored === 'en' || stored === 'uz') return stored
  } catch {
    /* storage unavailable: fall through to the browser language */
  }
  // The single-file preview build opens in Uzbek.
  if (import.meta.env.VITE_PREVIEW) return 'uz'
  if (typeof navigator !== 'undefined' && /^uz\b/i.test(navigator.language ?? '')) return 'uz'
  return 'en'
}

let current: Lang = detect()
if (typeof document !== 'undefined') document.documentElement.lang = current

export const getLang = (): Lang => current

/**
 * Switches the interface language. Labels are also read by module-level constants
 * (navigation, vocabularies), so the page is reloaded to apply the change everywhere.
 * Pass `reload: false` in tests.
 */
export function setLang(lang: Lang, { reload = true }: { reload?: boolean } = {}) {
  current = lang
  try {
    localStorage.setItem(STORAGE_KEY, lang)
  } catch {
    /* storage unavailable: the choice lasts for this page only */
  }
  if (typeof document !== 'undefined') document.documentElement.lang = lang
  if (reload && typeof window !== 'undefined') window.location.reload()
}

const template = (key: string): string => DICT[current][key] ?? key
const plain = (v: unknown): string => (v === null || v === undefined || typeof v === 'boolean' ? '' : String(v))

const fill = (text: string, args: unknown[]): string =>
  args.length ? text.replace(/\{(\d+)\}/g, (_, i: string) => plain(args[Number(i)])) : text

/** Translates an interface string. `{0}`, `{1}`… are replaced by the arguments. */
export function tr(key: string, ...args: unknown[]): string {
  return fill(template(key), args)
}

/**
 * Like `tr`, for an English string whose translation depends on where it is used:
 * "Distribution" is a pharmacokinetic stage in one place and a plant's range in another.
 * The dictionary entry is written `English text@context`.
 */
export function trc(context: string, key: string, ...args: unknown[]): string {
  return fill(DICT[current][`${key}@${context}`] ?? template(key), args)
}

/**
 * Shows a curated record text (a finding, a study design, a plant note) in the interface
 * language when a translation of that exact text exists; otherwise the text as curated.
 */
export function trd(text: string): string
export function trd(text: string | null | undefined): string | null
export function trd(text: string | null | undefined): string | null {
  if (text === null || text === undefined) return null
  return current === 'uz' ? (CONTENT_UZ[text] ?? UZ[text] ?? text) : text
}

/** Like `tr`, for text that contains React nodes: returns nodes when an argument is not plain text. */
export function trn(key: string, ...args: ReactNode[]): ReactNode {
  if (args.every((a) => a === null || a === undefined || typeof a !== 'object')) return tr(key, ...args)
  const parts = template(key).split(/\{(\d+)\}/)
  return createElement(Fragment, null, ...parts.map((part, i) => (i % 2 === 0 ? part : args[Number(part)])))
}
