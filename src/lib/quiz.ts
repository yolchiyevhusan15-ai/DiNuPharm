import { MECHANISMS } from '../data/mechanisms'
import type { DataIndex } from './data'
import { tr, trd } from './i18n'
import { EVIDENCE_LABEL } from './labels'
import type { Dataset, EvidenceLevel } from './types'

/**
 * Questions for the Learning Centre. Every question is built from a record in the database:
 * the correct answer is what the record says, the explanation repeats the record, and the
 * source is the record's own. No question is written by hand, so none can say more than
 * the database does.
 */
export const LEVELS = ['beginner', 'intermediate', 'advanced', 'research'] as const
export type Level = (typeof LEVELS)[number]
export const TOPICS = ['names', 'families', 'sources', 'classes', 'evidence', 'kinetics', 'mechanisms', 'interpretation'] as const
export type Topic = (typeof TOPICS)[number]

export const LEVEL_LABEL: Record<Level, string> = {
  beginner: tr('Beginner'),
  intermediate: tr('Intermediate'),
  advanced: tr('Advanced'),
  research: tr('Research level'),
}
export const TOPIC_LABEL: Record<Topic, string> = {
  names: tr('Plant names'),
  families: tr('Plant families'),
  sources: tr('Source plants of compounds'),
  classes: tr('Chemical classes'),
  evidence: tr('Evidence categories'),
  kinetics: tr('Pharmacokinetic values'),
  mechanisms: tr('Mechanisms of action'),
  interpretation: tr('Reading a finding'),
}
/** Points for a correct answer in the challenge. */
export const POINTS: Record<Level, number> = { beginner: 10, intermediate: 20, advanced: 30, research: 40 }
export const STREAK_BONUS = 5
export const STREAK_FROM = 3

export interface Question {
  id: string
  level: Level
  topic: Topic
  prompt: string
  /** A finding or name the prompt is about, shown as a quotation. */
  quote?: string
  options: string[]
  answer: number
  explanation: string
  source_id: string | null
  /** Where the record can be opened. */
  link: string
}

/** Small deterministic generator, so a session can be repeated and tested. */
export function rng(seed: number) {
  let a = seed >>> 0
  return () => {
    a = (a + 0x6d2b79f5) >>> 0
    let t = a
    t = Math.imul(t ^ (t >>> 15), t | 1)
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61)
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}
export function shuffle<T>(xs: T[], rand: () => number): T[] {
  const a = [...xs]
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(rand() * (i + 1))
    ;[a[i], a[j]] = [a[j], a[i]]
  }
  return a
}

const HUMAN: EvidenceLevel[] = ['clinical_trial', 'systematic_review']

/** Puts the correct answer among up to three other distinct choices, in a stable order. */
function choices(correct: string, others: string[], key: string): { options: string[]; answer: number } | null {
  const pool = [...new Set(others)].filter((o) => o !== correct)
  if (pool.length < 2) return null
  let h = 0
  for (const ch of key) h = (Math.imul(h, 31) + ch.charCodeAt(0)) >>> 0
  const rand = rng(h)
  const options = shuffle([correct, ...shuffle(pool, rand).slice(0, 3)], rand)
  return { options, answer: options.indexOf(correct) }
}

export function buildQuestions(data: Dataset, index: DataIndex): Question[] {
  const out: Question[] = []
  const add = (q: Omit<Question, 'options' | 'answer'>, correct: string, others: string[]) => {
    const c = choices(correct, others, q.id)
    if (c) out.push({ ...q, ...c })
  }
  const curated = data.plants.filter((p) => !p.checklist?.only)
  const latin = curated.map((p) => p.latin_name)
  const families = [...new Set(data.plants.map((p) => p.family))]

  for (const p of curated) {
    if (p.uz_name)
      add(
        {
          id: `name-${p.id}`,
          level: 'beginner',
          topic: 'names',
          prompt: tr('Which Latin name belongs to the plant called “{0}” in Uzbek?', p.uz_name),
          explanation: tr('{0} is {1}, family {2}.', p.uz_name, p.latin_name, p.family),
          source_id: p.origin_source_id,
          link: `/plants/${p.id}`,
        },
        p.latin_name,
        latin,
      )
  }
  for (const p of data.plants)
    add(
      {
        id: `family-${p.id}`,
        level: 'beginner',
        topic: 'families',
        prompt: tr('Which family does {0} belong to?', p.latin_name),
        explanation: tr('{0} is placed in the family {1}.', p.latin_name, p.family),
        source_id: p.checklist ? p.checklist.source_id : p.origin_source_id,
        link: `/plants/${p.id}`,
      },
      p.family,
      families,
    )

  for (const l of data.plant_compounds) {
    const plant = index.plant.get(l.plant_id)
    const compound = index.compound.get(l.compound_id)
    if (!plant || !compound) continue
    const linked = new Set((index.plantsOfCompound.get(compound.id) ?? []).map((x) => index.plant.get(x.plant_id)?.latin_name))
    add(
      {
        id: `source-${l.id}`,
        level: 'intermediate',
        topic: 'sources',
        prompt: tr('Which of these plants is recorded as a source of {0}?', compound.name),
        explanation: trd(l.note) ?? tr('{0} is linked to {1} in the cited source.', compound.name, plant.latin_name),
        source_id: l.source_id,
        link: `/compounds/${compound.id}`,
      },
      plant.latin_name,
      latin.filter((n) => !linked.has(n)),
    )
  }
  const classes = [...new Set(data.compounds.map((c) => c.compound_class))]
  for (const c of data.compounds)
    add(
      {
        id: `class-${c.id}`,
        level: 'intermediate',
        topic: 'classes',
        prompt: tr('To which chemical class does {0} belong?', c.name),
        explanation: c.subclass ? tr('{0} is recorded as {1} ({2}).', c.name, trd(c.compound_class), trd(c.subclass)) : tr('{0} is recorded as {1}.', c.name, trd(c.compound_class)),
        source_id: (index.plantsOfCompound.get(c.id) ?? [])[0]?.source_id ?? null,
        link: `/compounds/${c.id}`,
      },
      trd(c.compound_class),
      classes.map((x) => trd(x)),
    )

  const levels = Object.values(EVIDENCE_LABEL)
  for (const c of data.claims) {
    const link = c.plant_id ? `/plants/${c.plant_id}` : `/compounds/${c.compound_id}`
    add(
      {
        id: `evidence-${c.id}`,
        level: 'advanced',
        topic: 'evidence',
        prompt: tr('Which evidence category does this finding belong to?'),
        quote: trd(c.statement),
        explanation: c.study_design ? tr('Study design: {0}. Category: {1}.', trd(c.study_design), EVIDENCE_LABEL[c.evidence_level]) : tr('Category: {0}.', EVIDENCE_LABEL[c.evidence_level]),
        source_id: c.source_id,
        link,
      },
      EVIDENCE_LABEL[c.evidence_level],
      levels,
    )
    if (c.domain !== 'pharmacology') continue
    const human = HUMAN.includes(c.evidence_level)
    const no = tr('No. This kind of evidence cannot show that by itself.')
    const partly = tr('It is evidence from people, to be read with its limitations.')
    out.push({
      id: `reading-${c.id}`,
      level: 'research',
      topic: 'interpretation',
      prompt: tr('Does this finding, taken alone, establish that the treatment works in patients?'),
      quote: trd(c.statement),
      options: [tr('Yes. It proves clinical efficacy.'), no, partly],
      answer: human ? 2 : 1,
      explanation:
        tr('Category: {0}.', EVIDENCE_LABEL[c.evidence_level]) + (c.limitations ? ' ' + tr('Limitations recorded: {0}', trd(c.limitations)) : ''),
      source_id: c.source_id,
      link,
    })
  }

  const numeric = data.adme_records.filter((a) => a.value && a.unit)
  for (const a of numeric) {
    const compound = index.compound.get(a.compound_id)
    if (!compound) continue
    add(
      {
        id: `pk-${a.id}`,
        level: 'advanced',
        topic: 'kinetics',
        prompt: tr('For which compound was this value reported: {0} = {1} {2} ({3})?', trd(a.parameter), a.value, a.unit, trd(a.species) ?? tr('Species not stated')),
        explanation: trd(a.finding) ?? tr('{0}: {1} {2}.', compound.name, a.value, a.unit),
        source_id: a.source_id,
        link: `/compounds/${compound.id}`,
      },
      compound.name,
      numeric.map((x) => index.compound.get(x.compound_id)?.name).filter((x): x is string => Boolean(x)),
    )
  }

  const targets = MECHANISMS.map((m) => trd(m.target))
  for (const m of MECHANISMS) {
    const claim = index.claim.get(m.claim_id)
    if (!claim) continue
    add(
      {
        id: `mechanism-${m.id}`,
        level: 'advanced',
        topic: 'mechanisms',
        prompt: tr('Which target does this mechanism act on: {0}?', trd(m.title)),
        explanation: trd(claim.mechanism) ?? trd(claim.statement),
        source_id: claim.source_id,
        link: `/mechanisms?m=${m.id}`,
      },
      trd(m.target),
      targets,
    )
  }
  return out
}

/** A set of questions for one sitting. Family questions are many, so they are thinned first. */
export function session(all: Question[], level: Level | 'mixed', count: number, seed: number): Question[] {
  const rand = rng(seed)
  const pool = shuffle(level === 'mixed' ? all : all.filter((q) => q.level === level), rand)
  if (level !== 'mixed') {
    const perTopic = new Map<Topic, number>()
    const cap = Math.ceil(count / 2)
    return pool.filter((q) => {
      const n = perTopic.get(q.topic) ?? 0
      perTopic.set(q.topic, n + 1)
      return n < cap
    }).slice(0, count)
  }
  // mixed: the same number from every level, as far as the questions go
  const per = Math.ceil(count / LEVELS.length)
  return shuffle(LEVELS.flatMap((l) => pool.filter((q) => q.level === l).slice(0, per)), rand).slice(0, count)
}

/** Challenge score: points by level, plus a bonus for each answer in a run of three or more. */
export function score(answers: { level: Level; correct: boolean }[]): { points: number; correct: number; bestStreak: number } {
  let points = 0
  let streak = 0
  let bestStreak = 0
  let correct = 0
  for (const a of answers) {
    if (!a.correct) {
      streak = 0
      continue
    }
    correct++
    streak++
    bestStreak = Math.max(bestStreak, streak)
    points += POINTS[a.level] + (streak >= STREAK_FROM ? STREAK_BONUS : 0)
  }
  return { points, correct, bestStreak }
}

/* ------------------------------------------------------------ progress */

export interface Progress {
  topics: Partial<Record<Topic, { answered: number; correct: number }>>
  sessions: number
  best: number
}
const KEY = 'dinupharm.learn'
export const emptyProgress = (): Progress => ({ topics: {}, sessions: 0, best: 0 })

export function loadProgress(): Progress {
  try {
    const raw = JSON.parse(localStorage.getItem(KEY) ?? 'null') as Progress | null
    return raw && typeof raw === 'object' && raw.topics ? { ...emptyProgress(), ...raw } : emptyProgress()
  } catch {
    return emptyProgress()
  }
}
export function saveProgress(p: Progress) {
  try {
    localStorage.setItem(KEY, JSON.stringify(p))
  } catch {
    /* storage unavailable: progress simply lasts for this visit */
  }
}
export function record(p: Progress, topic: Topic, correct: boolean): Progress {
  const t = p.topics[topic] ?? { answered: 0, correct: 0 }
  return { ...p, topics: { ...p.topics, [topic]: { answered: t.answered + 1, correct: t.correct + (correct ? 1 : 0) } } }
}
/** Topics answered at least three times with under 60% correct. */
export function weakTopics(p: Progress): Topic[] {
  return TOPICS.filter((t) => {
    const s = p.topics[t]
    return s && s.answered >= 3 && s.correct / s.answered < 0.6
  })
}
