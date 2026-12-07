import {
  Activity,
  BookOpen,
  GitCompareArrows,
  GraduationCap,
  Home,
  Leaf,
  Lightbulb,
  Map as MapIcon,
  Pill,
  ShieldAlert,
  Waypoints,
  Workflow,
  type LucideIcon,
} from 'lucide-react'
import { tr } from '../../lib/i18n'

export interface NavItem {
  to: string
  label: string
  short: string
  icon: LucideIcon
  description: string
  /** `main`: the path a reader follows from plant to medicine. `more`: reference sections. */
  group: 'main' | 'more'
}

/**
 * Navigation in the order a reader needs it: the plant, the medicine isolated from it,
 * how the body handles it, what is still unknown. Reference sections come after.
 */
export const NAV: NavItem[] = [
  { to: '/', label: tr('Home'), short: tr('Home'), icon: Home, description: tr('Start here: search and overview'), group: 'main' },
  { to: '/plants', label: tr('Medicinal Plants'), short: tr('Plants'), icon: Leaf, description: tr('Plants recorded in Uzbekistan and what is isolated from them'), group: 'main' },
  { to: '/compounds', label: tr('Medicines & Compounds'), short: tr('Medicines'), icon: Pill, description: tr('What each compound is used for'), group: 'main' },
  { to: '/adme', label: tr('Pharmacokinetics'), short: tr('Kinetics'), icon: Waypoints, description: tr('How the body absorbs, distributes and removes each compound'), group: 'main' },
  { to: '/opportunities', label: tr('Promising Directions'), short: tr('Future'), icon: Lightbulb, description: tr('What still has to be studied'), group: 'main' },
  { to: '/mechanisms', label: tr('Mechanism Explorer'), short: tr('Mechanisms'), icon: Workflow, description: tr('How the compounds act, step by step'), group: 'more' },
  { to: '/learn', label: tr('Learning Centre'), short: tr('Learn'), icon: GraduationCap, description: tr('Flashcards, quizzes and a knowledge challenge'), group: 'more' },
  { to: '/pharmacology', label: tr('Pharmacology'), short: tr('Pharmacology'), icon: Activity, description: tr('Findings by evidence category'), group: 'more' },
  { to: '/safety', label: tr('Safety & Interactions'), short: tr('Safety'), icon: ShieldAlert, description: tr('Toxicity, adverse effects, interactions'), group: 'more' },
  { to: '/map', label: tr('Map of Records'), short: tr('Map'), icon: MapIcon, description: tr('Where the plants were collected or observed'), group: 'more' },
  { to: '/library', label: tr('Research Library'), short: tr('Library'), icon: BookOpen, description: tr('References with citation export'), group: 'more' },
  { to: '/compare', label: tr('Comparison'), short: tr('Compare'), icon: GitCompareArrows, description: tr('Side-by-side evidence comparison'), group: 'more' },
]

/** Destinations shown in the mobile bottom bar; the rest live under "More". */
export const MOBILE_PRIMARY = ['/', '/plants', '/compounds', '/opportunities']
