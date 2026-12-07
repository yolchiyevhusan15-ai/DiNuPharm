import { ArrowRight, Check, RotateCcw, Trophy, X } from 'lucide-react'
import { useMemo, useState } from 'react'
import { Link, useSearchParams } from 'react-router'
import { Cite } from '../components/Cite'
import { STAGE_LABEL } from '../components/drugs'
import { Badge, Button, Card, EmptyState, Notice, PageHeader, Stat, TabPanel, Tabs, cx } from '../components/ui'
import { useData } from '../lib/data'
import { allDrugs } from '../lib/drugs'
import { tr, trd, trn } from '../lib/i18n'
import { EVIDENCE_LABEL } from '../lib/labels'
import {
  buildQuestions,
  emptyProgress,
  LEVEL_LABEL,
  LEVELS,
  loadProgress,
  POINTS,
  record,
  rng,
  saveProgress,
  score,
  session,
  shuffle,
  STREAK_BONUS,
  STREAK_FROM,
  TOPIC_LABEL,
  TOPICS,
  weakTopics,
  type Level,
  type Progress,
  type Question,
} from '../lib/quiz'
import type { Claim, EvidenceLevel } from '../lib/types'

const newSeed = () => Math.floor(Math.random() * 2 ** 31)

/* ------------------------------------------------------------ question runner */

function Runner({ questions, challenge, onProgress, onRestart }: { questions: Question[]; challenge: boolean; onProgress: (q: Question, ok: boolean) => void; onRestart: () => void }) {
  const [i, setI] = useState(0)
  const [picked, setPicked] = useState<number | null>(null)
  const [answers, setAnswers] = useState<{ level: Level; correct: boolean; topic: Question['topic'] }[]>([])
  if (questions.length === 0) return <EmptyState title={tr('No question can be built yet')}>{tr('Questions are made from the records in the database.')}</EmptyState>

  if (i >= questions.length) {
    const s = score(answers)
    const missed = [...new Set(answers.filter((a) => !a.correct).map((a) => a.topic))]
    return (
      <Card className="text-center">
        <Trophy aria-hidden className="mx-auto size-10 text-gold-ink" />
        <h2 className="mt-2 text-xl font-semibold">{trn('{0} of {1} correct', s.correct, questions.length)}</h2>
        {challenge && <p className="mt-1 font-display text-3xl font-bold text-forest tabular-nums">{trn('{0} points', s.points)}</p>}
        {challenge && <p className="text-sm text-subtle">{trn('Longest run of correct answers: {0}', s.bestStreak)}</p>}
        {missed.length > 0 && (
          <p className="mt-3 text-sm text-ink">
            {tr('Worth another look:')} {missed.map((t) => TOPIC_LABEL[t]).join(', ')}
          </p>
        )}
        <Button variant="primary" className="mt-4" onClick={onRestart}>
          <RotateCcw aria-hidden className="size-4" /> {tr('New set of questions')}
        </Button>
      </Card>
    )
  }

  const q = questions[i]
  const answered = picked !== null
  const choose = (n: number) => {
    if (answered) return
    setPicked(n)
    const ok = n === q.answer
    setAnswers((a) => [...a, { level: q.level, correct: ok, topic: q.topic }])
    onProgress(q, ok)
  }
  return (
    <Card>
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
        <p className="text-sm text-subtle" role="status">
          {trn('Question {0} of {1}', i + 1, questions.length)}
        </p>
        <span className="flex flex-wrap gap-2">
          <Badge tone="gold">{LEVEL_LABEL[q.level]}</Badge>
          <Badge>{TOPIC_LABEL[q.topic]}</Badge>
          {challenge && <Badge tone="info">{trn('{0} points', POINTS[q.level])}</Badge>}
        </span>
      </div>
      <h2 className="text-lg font-semibold">{q.prompt}</h2>
      {q.quote && <blockquote className="mt-2 border-l-4 border-gold pl-3 text-ink">{q.quote}</blockquote>}
      <ul className="mt-4 grid gap-2 sm:grid-cols-2">
        {q.options.map((o, n) => {
          const right = answered && n === q.answer
          const wrong = answered && n === picked && n !== q.answer
          return (
            <li key={o}>
              <button
                type="button"
                disabled={answered}
                onClick={() => choose(n)}
                className={cx(
                  'flex min-h-12 w-full items-center gap-2 rounded-xl border-2 px-3.5 py-2.5 text-left text-sm font-medium transition-colors',
                  right ? 'border-forest bg-botanical-tint text-forest' : wrong ? 'border-warn bg-warn-tint text-ink' : 'border-line bg-white text-ink',
                  !answered && 'hover:border-botanical',
                )}
              >
                {right && <Check aria-hidden className="size-4 shrink-0" />}
                {wrong && <X aria-hidden className="size-4 shrink-0" />}
                <span>{o}</span>
                {right && <span className="sr-only">{tr('Correct answer')}</span>}
              </button>
            </li>
          )
        })}
      </ul>
      {answered && (
        <div className="mt-4 rounded-xl border border-line bg-ivory p-3.5 text-sm" role="status">
          <p className="font-semibold text-forest">{picked === q.answer ? tr('Correct.') : tr('Not quite. The record says:')}</p>
          <p className="mt-1 text-ink">{q.explanation}</p>
          <p className="mt-2 flex flex-wrap items-center gap-3">
            <Cite id={q.source_id} />
            <Link to={q.link} className="font-semibold text-botanical hover:text-forest">
              {tr('Open the record')}
            </Link>
          </p>
          <Button
            variant="primary"
            className="mt-3"
            onClick={() => {
              setPicked(null)
              setI((n) => n + 1)
            }}
          >
            {i === questions.length - 1 ? tr('See the result') : tr('Next question')} <ArrowRight aria-hidden className="size-4" />
          </Button>
        </div>
      )}
    </Card>
  )
}

/* ------------------------------------------------------------ flashcards */

function Flashcards() {
  const { data, index } = useData()
  const cards = useMemo(() => allDrugs(data, index).filter((d) => d.plants.length > 0), [data, index])
  const [i, setI] = useState(0)
  const [open, setOpen] = useState(false)
  if (cards.length === 0) return <EmptyState title={tr('No card can be built yet')}>{tr('Cards are made from the compounds linked to a plant.')}</EmptyState>
  const d = cards[i % cards.length]
  return (
    <div className="mx-auto max-w-xl">
      <button
        type="button"
        aria-expanded={open}
        onClick={() => setOpen((o) => !o)}
        className="flex min-h-64 w-full flex-col items-center justify-center rounded-card border border-line bg-white p-6 text-center shadow-card transition hover:border-botanical/60"
      >
        {!open ? (
          <>
            <span className="text-xs font-semibold tracking-wide text-subtle uppercase">{tr('Which plant, and what is it used for?')}</span>
            <span className="mt-3 font-display text-3xl font-bold text-forest">{d.compound.name}</span>
            <span className="mt-4 text-sm text-subtle">{tr('Tap to turn the card')}</span>
          </>
        ) : (
          <>
            <Badge tone={d.stage === 'medicine' ? 'solid' : 'gold'}>{STAGE_LABEL[d.stage]}</Badge>
            <span className="mt-3 text-ink">
              {d.plants.map((p) => p.latin_name).join(', ')}
              {d.plants[0].uz_name ? ` (${d.plants[0].uz_name})` : ''}
            </span>
            <span className="mt-1 text-sm text-subtle">{[trd(d.compound.compound_class), trd(d.compound.subclass)].filter(Boolean).join(' · ')}</span>
            <span className="mt-3 text-sm text-ink">{d.use ? trd(d.use.statement) : tr('No sourced record of a medical use has been entered.')}</span>
            {d.usePlant && <span className="mt-1 text-xs text-subtle">{tr('This finding is about the plant preparation, not the pure compound.')}</span>}
          </>
        )}
      </button>
      {open && d.use && (
        <p className="mt-2 text-center text-sm">
          <Cite id={d.use.source_id} />
        </p>
      )}
      <div className="mt-4 flex items-center justify-between gap-3">
        <Button
          onClick={() => {
            setOpen(false)
            setI((n) => (n - 1 + cards.length) % cards.length)
          }}
        >
          {tr('Previous')}
        </Button>
        <span className="text-sm text-subtle" role="status">
          {trn('Card {0} of {1}', (i % cards.length) + 1, cards.length)}
        </span>
        <Button
          variant="primary"
          onClick={() => {
            setOpen(false)
            setI((n) => (n + 1) % cards.length)
          }}
        >
          {tr('Next')}
        </Button>
      </div>
    </div>
  )
}

/* ------------------------------------------------------------ matching */

function Matching() {
  const { data, index } = useData()
  const [seed, setSeed] = useState(newSeed)
  const pairs = useMemo(() => {
    const rand = rng(seed)
    const out: { compound: string; plant: string; id: string }[] = []
    const usedPlants = new Set<string>()
    const usedCompounds = new Set<string>()
    for (const l of shuffle(data.plant_compounds, rand)) {
      const c = index.compound.get(l.compound_id)
      const p = index.plant.get(l.plant_id)
      if (!c || !p || usedPlants.has(p.id) || usedCompounds.has(c.id)) continue
      // a compound found in several plants would make two answers right
      if ((index.plantsOfCompound.get(c.id) ?? []).length > 1) continue
      usedPlants.add(p.id)
      usedCompounds.add(c.id)
      out.push({ compound: c.name, plant: p.latin_name, id: l.id })
      if (out.length === 5) break
    }
    return { left: out, right: shuffle(out, rand) }
  }, [data, index, seed])
  const [left, setLeft] = useState<string | null>(null)
  const [done, setDone] = useState<Record<string, boolean>>({})
  const [miss, setMiss] = useState(0)
  const finished = pairs.left.length > 0 && pairs.left.every((p) => done[p.id])
  const pick = (id: string) => {
    if (!left) return
    if (left === id) setDone((d) => ({ ...d, [id]: true }))
    else setMiss((m) => m + 1)
    setLeft(null)
  }
  return (
    <Card>
      <h2 className="text-lg font-semibold">{tr('Match each compound with its source plant')}</h2>
      <p className="mt-1 text-sm text-subtle">{tr('Choose a compound, then the plant it is recorded for.')}</p>
      <div className="mt-4 grid grid-cols-2 gap-3">
        <ul className="space-y-2">
          {pairs.left.map((p) => (
            <li key={p.id}>
              <button
                type="button"
                disabled={done[p.id]}
                aria-pressed={left === p.id}
                onClick={() => setLeft(p.id)}
                className={cx('min-h-12 w-full rounded-xl border-2 px-3 py-2 text-left text-sm font-semibold', done[p.id] ? 'border-forest bg-botanical-tint text-forest' : left === p.id ? 'border-gold-ink bg-gold-tint text-ink' : 'border-line bg-white text-ink hover:border-botanical')}
              >
                {p.compound}
              </button>
            </li>
          ))}
        </ul>
        <ul className="space-y-2">
          {pairs.right.map((p) => (
            <li key={p.id}>
              <button
                type="button"
                disabled={done[p.id] || !left}
                onClick={() => pick(p.id)}
                className={cx('min-h-12 w-full rounded-xl border-2 px-3 py-2 text-left text-sm', done[p.id] ? 'border-forest bg-botanical-tint text-forest' : 'border-line bg-white text-ink', left && !done[p.id] && 'hover:border-botanical')}
              >
                <i className="latin">{p.plant}</i>
              </button>
            </li>
          ))}
        </ul>
      </div>
      <p className="mt-4 text-sm text-subtle" role="status">
        {finished ? trn('All matched, with {0} wrong tries.', miss) : trn('{0} of {1} matched · {2} wrong tries', pairs.left.filter((p) => done[p.id]).length, pairs.left.length, miss)}
      </p>
      {finished && (
        <Button
          variant="primary"
          className="mt-3"
          onClick={() => {
            setDone({})
            setMiss(0)
            setSeed(newSeed())
          }}
        >
          <RotateCcw aria-hidden className="size-4" /> {tr('New set')}
        </Button>
      )}
    </Card>
  )
}

/* ------------------------------------------------------------ sorting by evidence */

const BUCKETS: { id: string; label: string; levels: EvidenceLevel[] }[] = [
  { id: 'traditional', label: tr('Traditional use'), levels: ['traditional'] },
  { id: 'lab', label: tr('Laboratory or animal study'), levels: ['in_vitro', 'animal'] },
  { id: 'human', label: tr('Study in people'), levels: ['case_report', 'clinical_trial', 'systematic_review'] },
  { id: 'review', label: tr('Narrative review'), levels: ['narrative_review'] },
]

function Sorting() {
  const { data } = useData()
  const [seed, setSeed] = useState(newSeed)
  const items = useMemo(() => {
    const rand = rng(seed)
    const byBucket = BUCKETS.flatMap((b) => shuffle(data.claims.filter((c) => b.levels.includes(c.evidence_level)), rand).slice(0, 2))
    return shuffle(byBucket, rand)
  }, [data.claims, seed])
  const [placed, setPlaced] = useState<Record<string, string>>({})
  const [checked, setChecked] = useState(false)
  const right = (c: Claim) => BUCKETS.find((b) => b.levels.includes(c.evidence_level))!.id
  const correct = items.filter((c) => placed[c.id] === right(c)).length
  return (
    <Card>
      <h2 className="text-lg font-semibold">{tr('Sort the findings by the kind of evidence')}</h2>
      <p className="mt-1 text-sm text-subtle">{tr('For each finding choose where it belongs, then check.')}</p>
      <ol className="mt-4 space-y-3">
        {items.map((c) => {
          const ok = checked && placed[c.id] === right(c)
          return (
            <li key={c.id} className={cx('rounded-xl border-2 p-3', checked ? (ok ? 'border-forest bg-botanical-tint/60' : 'border-warn bg-warn-tint') : 'border-line bg-white')}>
              <p className="text-sm text-ink">{trd(c.statement)}</p>
              <div className="mt-2 flex flex-wrap gap-1.5" role="group" aria-label={tr('Kind of evidence')}>
                {BUCKETS.map((b) => (
                  <button
                    key={b.id}
                    type="button"
                    disabled={checked}
                    aria-pressed={placed[c.id] === b.id}
                    onClick={() => setPlaced((p) => ({ ...p, [c.id]: b.id }))}
                    className={cx('min-h-9 rounded-full border px-3 text-xs font-semibold', placed[c.id] === b.id ? 'border-forest bg-forest text-white' : 'border-line bg-white text-forest hover:border-botanical')}
                  >
                    {b.label}
                  </button>
                ))}
              </div>
              {checked && (
                <p className="mt-2 flex flex-wrap items-center gap-2 text-sm">
                  <span className="font-semibold text-forest">{EVIDENCE_LABEL[c.evidence_level]}</span>
                  {c.study_design && <span className="text-subtle">{trd(c.study_design)}</span>}
                  <Cite id={c.source_id} />
                </p>
              )}
            </li>
          )
        })}
      </ol>
      <div className="mt-4 flex flex-wrap items-center gap-3">
        {!checked ? (
          <Button variant="primary" disabled={items.some((c) => !placed[c.id])} onClick={() => setChecked(true)}>
            {tr('Check')}
          </Button>
        ) : (
          <>
            <span className="font-semibold text-forest" role="status">
              {trn('{0} of {1} correct', correct, items.length)}
            </span>
            <Button
              variant="primary"
              onClick={() => {
                setPlaced({})
                setChecked(false)
                setSeed(newSeed())
              }}
            >
              <RotateCcw aria-hidden className="size-4" /> {tr('New set')}
            </Button>
          </>
        )}
      </div>
    </Card>
  )
}

/* ------------------------------------------------------------ page */

export default function Learn() {
  const { data, index, loading } = useData()
  const [params, setParams] = useSearchParams()
  const tab = params.get('tab') ?? 'quiz'
  const all = useMemo(() => buildQuestions(data, index), [data, index])
  const [level, setLevel] = useState<Level>('beginner')
  const [seed, setSeed] = useState(newSeed)
  const [progress, setProgress] = useState<Progress>(loadProgress)
  const quiz = useMemo(() => session(all, level, 8, seed), [all, level, seed])
  const challenge = useMemo(() => session(all, 'mixed', 12, seed + 1), [all, seed])
  const [challengeAnswers, setChallengeAnswers] = useState<{ level: Level; correct: boolean }[]>([])

  const onProgress = (isChallenge: boolean) => (q: Question, ok: boolean) => {
    let next = record(progress, q.topic, ok)
    if (isChallenge) {
      const answers = [...challengeAnswers, { level: q.level, correct: ok }]
      setChallengeAnswers(answers)
      if (answers.length === challenge.length) next = { ...next, sessions: next.sessions + 1, best: Math.max(next.best, score(answers).points) }
    }
    saveProgress(next)
    setProgress(next)
  }
  const restart = () => {
    setChallengeAnswers([])
    setSeed(newSeed())
  }
  const weak = weakTopics(progress)
  const answered = TOPICS.reduce((n, t) => n + (progress.topics[t]?.answered ?? 0), 0)
  const correct = TOPICS.reduce((n, t) => n + (progress.topics[t]?.correct ?? 0), 0)

  return (
    <>
      <PageHeader
        eyebrow={tr('Learning Centre')}
        title={tr('Learn from the records')}
        lead={tr('Flashcards, quizzes, matching and sorting exercises for students of medicine and pharmacy. Every question is built from a record in the database, so each answer comes with its source.')}
      />
      <Tabs
        label={tr('Learning activities')}
        active={tab}
        onChange={(t) => setParams(t === 'quiz' ? {} : { tab: t }, { replace: true })}
        tabs={[
          { id: 'quiz', label: tr('Quiz') },
          { id: 'cards', label: tr('Flashcards') },
          { id: 'match', label: tr('Matching') },
          { id: 'sort', label: tr('Sorting') },
          { id: 'challenge', label: tr('Challenge') },
          { id: 'progress', label: tr('My progress') },
        ]}
      />
      {loading ? null : (
        <>
          <TabPanel id="quiz" active={tab}>
            <div role="group" aria-label={tr('Difficulty')} className="mb-4 flex flex-wrap gap-2">
              {LEVELS.map((l) => (
                <button
                  key={l}
                  type="button"
                  aria-pressed={level === l}
                  onClick={() => {
                    setLevel(l)
                    setSeed(newSeed())
                  }}
                  className={cx('min-h-10 rounded-full border px-4 text-sm font-semibold transition-colors', level === l ? 'border-forest bg-forest text-white' : 'border-line bg-white text-forest hover:border-botanical')}
                >
                  {LEVEL_LABEL[l]} <span className={cx('ml-1 tabular-nums', level === l ? 'text-white/80' : 'text-subtle')}>{all.filter((q) => q.level === l).length}</span>
                </button>
              ))}
            </div>
            <Runner key={`quiz-${level}-${seed}`} questions={quiz} challenge={false} onProgress={onProgress(false)} onRestart={restart} />
          </TabPanel>
          <TabPanel id="cards" active={tab}>
            <Flashcards />
          </TabPanel>
          <TabPanel id="match" active={tab}>
            <Matching />
          </TabPanel>
          <TabPanel id="sort" active={tab}>
            <Sorting />
          </TabPanel>
          <TabPanel id="challenge" active={tab}>
            <div className="mb-4">
              <Notice title={tr('How the score is counted')}>
                {tr('Twelve questions from all four levels. A correct answer gives {0}, {1}, {2} or {3} points by level; from {5} correct answers in a row each one adds {4} more. Nothing is taken away for a wrong answer.', POINTS.beginner, POINTS.intermediate, POINTS.advanced, POINTS.research, STREAK_BONUS, STREAK_FROM)}{' '}
                {trn('Your best score: {0}.', progress.best)}
              </Notice>
            </div>
            <Runner key={`challenge-${seed}`} questions={challenge} challenge onProgress={onProgress(true)} onRestart={restart} />
          </TabPanel>
          <TabPanel id="progress" active={tab}>
            <Card>
              <dl className="grid grid-cols-2 gap-4 md:grid-cols-4">
                <Stat label={tr('Questions answered')} value={answered} />
                <Stat label={tr('Answered correctly')} value={answered ? `${Math.round((correct / answered) * 100)}%` : '—'} />
                <Stat label={tr('Challenges finished')} value={progress.sessions} />
                <Stat label={tr('Best challenge score')} value={progress.best} />
              </dl>
              <h2 className="mt-6 text-base font-semibold">{tr('By topic')}</h2>
              <ul className="mt-2 space-y-2">
                {TOPICS.map((t) => {
                  const s = progress.topics[t]
                  const pct = s && s.answered ? Math.round((s.correct / s.answered) * 100) : null
                  return (
                    <li key={t} className="text-sm">
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-ink">
                          {TOPIC_LABEL[t]} {weak.includes(t) && <Badge tone="warn">{tr('Needs practice')}</Badge>}
                        </span>
                        <span className="text-subtle tabular-nums">{s ? trn('{0} of {1}', s.correct, s.answered) : tr('Not tried yet')}</span>
                      </div>
                      <div className="mt-1 h-2 overflow-hidden rounded-full bg-line" aria-hidden>
                        <div className="h-full rounded-full bg-botanical" style={{ width: `${pct ?? 0}%` }} />
                      </div>
                    </li>
                  )
                })}
              </ul>
              <p className="mt-4 border-t border-line pt-3 text-xs text-subtle">{tr('Progress is kept in this browser only. A topic needs practice when fewer than 60% of at least three answers were correct.')}</p>
              <Button
                className="mt-3"
                onClick={() => {
                  const p = emptyProgress()
                  saveProgress(p)
                  setProgress(p)
                }}
              >
                {tr('Clear my progress')}
              </Button>
            </Card>
          </TabPanel>
        </>
      )}
    </>
  )
}
