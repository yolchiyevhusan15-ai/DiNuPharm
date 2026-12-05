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

export interface NavItem {
  to: string
  label: string
  short: string
  icon: LucideIcon
  description: string
}

/** The ten primary destinations, in the order specified for the product. */
export const NAV: NavItem[] = [
  { to: '/', label: 'Dashboard', short: 'Home', icon: LayoutDashboard, description: 'Overview and search' },
  { to: '/plants', label: 'Medicinal Plants', short: 'Plants', icon: Leaf, description: 'Catalog of plants recorded in Uzbekistan' },
  { to: '/compounds', label: 'Phytochemistry', short: 'Compounds', icon: FlaskConical, description: 'Bioactive compounds and their source plants' },
  { to: '/pharmacology', label: 'Pharmacology', short: 'Pharmacology', icon: Activity, description: 'Findings by evidence category' },
  { to: '/adme', label: 'PhytoADME', short: 'ADME', icon: Waypoints, description: 'Pharmacokinetic evidence explorer' },
  { to: '/safety', label: 'Safety & Interactions', short: 'Safety', icon: ShieldAlert, description: 'Toxicity, adverse effects, interactions' },
  { to: '/map', label: 'GeoPhyto Map', short: 'Map', icon: MapIcon, description: 'Occurrence records across Uzbekistan' },
  { to: '/opportunities', label: 'Research Opportunities', short: 'Gaps', icon: Lightbulb, description: 'Literature gaps and open questions' },
  { to: '/library', label: 'Research Library', short: 'Library', icon: BookOpen, description: 'References with citation export' },
  { to: '/compare', label: 'Compound Comparison', short: 'Compare', icon: GitCompareArrows, description: 'Side-by-side evidence comparison' },
]

/** Five destinations shown in the mobile bottom bar; the rest live under "More". */
export const MOBILE_PRIMARY = ['/', '/plants', '/compounds', '/map']
