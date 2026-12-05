import {
  Activity,
  BookOpen,
  FlaskConical,
  GitCompareArrows,
  LayoutDashboard,
  Leaf,
  Lightbulb,
  Map as MapIcon,
  ShieldAlert,
  Waypoints,
  type LucideIcon,
} from 'lucide-react'
import { tr } from '../../lib/i18n'

export interface NavItem {
  to: string
  label: string
  short: string
  icon: LucideIcon
  description: string
}

/** The ten primary destinations, in the order specified for the product. */
export const NAV: NavItem[] = [
  { to: '/', label: tr('Dashboard'), short: tr('Home'), icon: LayoutDashboard, description: tr('Overview and search') },
  { to: '/plants', label: tr('Medicinal Plants'), short: tr('Plants'), icon: Leaf, description: tr('Catalog of plants recorded in Uzbekistan') },
  { to: '/compounds', label: tr('Phytochemistry'), short: tr('Compounds'), icon: FlaskConical, description: tr('Bioactive compounds and their source plants') },
  { to: '/pharmacology', label: tr('Pharmacology'), short: tr('Pharmacology'), icon: Activity, description: tr('Findings by evidence category') },
  { to: '/adme', label: tr('PhytoADME'), short: tr('ADME'), icon: Waypoints, description: tr('Pharmacokinetic evidence explorer') },
  { to: '/safety', label: tr('Safety & Interactions'), short: tr('Safety'), icon: ShieldAlert, description: tr('Toxicity, adverse effects, interactions') },
  { to: '/map', label: tr('GeoPhyto Map'), short: tr('Map'), icon: MapIcon, description: tr('Occurrence records across Uzbekistan') },
  { to: '/opportunities', label: tr('Research Opportunities'), short: tr('Gaps'), icon: Lightbulb, description: tr('Literature gaps and open questions') },
  { to: '/library', label: tr('Research Library'), short: tr('Library'), icon: BookOpen, description: tr('References with citation export') },
  { to: '/compare', label: tr('Compound Comparison'), short: tr('Compare'), icon: GitCompareArrows, description: tr('Side-by-side evidence comparison') },
]

/** Five destinations shown in the mobile bottom bar; the rest live under "More". */
export const MOBILE_PRIMARY = ['/', '/plants', '/compounds', '/map']
