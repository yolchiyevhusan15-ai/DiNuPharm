import { Link } from 'react-router'
import type { Plant } from '../../lib/types'
import { cx } from '../ui'
import { tr } from '../../lib/i18n'

interface Node {
  rank: string
  name: string
  children: Node[]
  plant?: Plant
}

const RANK_LABEL: Record<string, string> = { Class: tr('Class'), Order: tr('Order'), Family: tr('Family'), Genus: tr('Genus'), Species: tr('Species') }

function build(plants: Plant[]): Node[] {
  const root: Node = { rank: 'root', name: '', children: [] }
  for (const p of plants) {
    const path: [string, string][] = [
      ['Class', p.plant_class ?? tr('Class not recorded')],
      ['Order', p.plant_order ?? tr('Order not recorded')],
      ['Family', p.family],
      ['Genus', p.genus],
    ]
    let node = root
    for (const [rank, name] of path) {
      let next = node.children.find((c) => c.rank === rank && c.name === name)
      if (!next) {
        next = { rank, name, children: [] }
        node.children.push(next)
      }
      node = next
    }
    node.children.push({ rank: 'Species', name: p.latin_name, children: [], plant: p })
  }
  const sort = (n: Node) => {
    n.children.sort((a, b) => a.name.localeCompare(b.name))
    n.children.forEach(sort)
  }
  sort(root)
  return root.children
}

function Branch({ node, highlight }: { node: Node; highlight?: string }) {
  const isSpecies = node.rank === 'Species'
  return (
    <li className="relative pl-5 before:absolute before:top-0 before:left-0 before:h-full before:w-px before:bg-line last:before:h-3.5 after:absolute after:top-3.5 after:left-0 after:h-px after:w-3.5 after:bg-line">
      <div className="flex items-baseline gap-2 py-1">
        <span className="w-12 shrink-0 text-[0.62rem] font-semibold tracking-wider text-muted uppercase">{RANK_LABEL[node.rank] ?? node.rank}</span>
        {isSpecies && node.plant ? (
          <Link
            to={`/plants/${node.plant.id}`}
            className={cx('latin text-sm font-medium text-botanical hover:text-forest', highlight === node.plant.id && 'rounded bg-gold-tint px-1 font-semibold text-forest')}
            aria-current={highlight === node.plant.id ? 'true' : undefined}
          >
            {node.name}
          </Link>
        ) : (
          <span className={cx('text-sm text-ink', node.rank === 'Genus' && 'latin', node.rank === 'Family' && 'font-semibold')}>{node.name}</span>
        )}
      </div>
      {node.children.length > 0 && (
        <ul>
          {node.children.map((c) => (
            <Branch key={`${c.rank}-${c.name}`} node={c} highlight={highlight} />
          ))}
        </ul>
      )}
    </li>
  )
}

/** Taxonomy tree built from the classification stored with each plant (GBIF backbone). */
export function TaxonomyTree({ plants, highlight }: { plants: Plant[]; highlight?: string }) {
  const roots = build(plants)
  return (
    <ul aria-label={tr('Taxonomy tree')} className="[&>li]:pl-0 [&>li]:before:hidden [&>li]:after:hidden">
      {roots.map((n) => (
        <Branch key={`${n.rank}-${n.name}`} node={n} highlight={highlight} />
      ))}
    </ul>
  )
}
