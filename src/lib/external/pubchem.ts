import { z } from 'zod'
import { fetchExternal } from './http'

/** PubChem PUG REST — https://pubchem.ncbi.nlm.nih.gov/docs/pug-rest — max 5 requests per second. */
const API = 'https://pubchem.ncbi.nlm.nih.gov/rest/pug'
const opts = { source: 'PubChem', minIntervalMs: 250 }

const table = z.object({
  PropertyTable: z.object({
    Properties: z.array(
      z.object({
        CID: z.number(),
        MolecularFormula: z.string().optional(),
        MolecularWeight: z.union([z.string(), z.number()]).optional(),
        IUPACName: z.string().optional(),
        InChIKey: z.string().optional(),
        Title: z.string().optional(),
      }),
    ),
  }),
})

export interface PubChemCompound {
  cid: number
  title: string | null
  formula: string | null
  molecularWeight: number | null
  iupacName: string | null
  inchikey: string | null
  url: string
  imageUrl: string
}

const PROPS = 'MolecularFormula,MolecularWeight,IUPACName,InChIKey,Title'

function shape(p: z.infer<typeof table>['PropertyTable']['Properties'][number]): PubChemCompound {
  const mw = p.MolecularWeight === undefined ? null : Number(p.MolecularWeight)
  return {
    cid: p.CID,
    title: p.Title ?? null,
    formula: p.MolecularFormula ?? null,
    molecularWeight: mw !== null && Number.isFinite(mw) ? mw : null,
    iupacName: p.IUPACName ?? null,
    inchikey: p.InChIKey ?? null,
    url: `https://pubchem.ncbi.nlm.nih.gov/compound/${p.CID}`,
    imageUrl: `${API}/compound/cid/${p.CID}/PNG?image_size=400x400`,
  }
}

export async function compoundByCid(cid: number): Promise<PubChemCompound> {
  const parsed = table.parse(await fetchExternal(`${API}/compound/cid/${cid}/property/${PROPS}/JSON`, opts))
  return shape(parsed.PropertyTable.Properties[0])
}

/** Used when no CID is stored yet; the result is labelled "resolved by name" in the interface. */
export async function compoundByName(name: string): Promise<PubChemCompound> {
  const parsed = table.parse(
    await fetchExternal(`${API}/compound/name/${encodeURIComponent(name)}/property/${PROPS}/JSON`, opts),
  )
  return shape(parsed.PropertyTable.Properties[0])
}

export interface Atom {
  element: string
  x: number
  y: number
  z: number
}
export interface Bond {
  a: number
  b: number
  order: number
}
export interface Molecule {
  atoms: Atom[]
  bonds: Bond[]
}

/** Parses the atom and bond blocks of an MDL V2000 molfile/SDF record. */
export function parseSdf(sdf: string): Molecule {
  const lines = sdf.split(/\r?\n/)
  const countsIndex = lines.findIndex((l) => /V2000\s*$/.test(l))
  if (countsIndex < 0) throw new Error('Unsupported structure file: expected an MDL V2000 record.')
  const counts = lines[countsIndex]
  const nAtoms = Number(counts.slice(0, 3))
  const nBonds = Number(counts.slice(3, 6))
  if (!Number.isInteger(nAtoms) || nAtoms <= 0) throw new Error('The structure file contains no atoms.')
  const atoms: Atom[] = []
  for (let i = 1; i <= nAtoms; i++) {
    const l = lines[countsIndex + i] ?? ''
    const x = Number(l.slice(0, 10))
    const y = Number(l.slice(10, 20))
    const z = Number(l.slice(20, 30))
    const element = l.slice(31, 34).trim()
    if (![x, y, z].every(Number.isFinite) || !element) throw new Error('The structure file has a malformed atom line.')
    atoms.push({ element, x, y, z })
  }
  const bonds: Bond[] = []
  for (let i = 1; i <= nBonds; i++) {
    const l = lines[countsIndex + nAtoms + i] ?? ''
    const a = Number(l.slice(0, 3)) - 1
    const b = Number(l.slice(3, 6)) - 1
    const order = Number(l.slice(6, 9)) || 1
    if (a >= 0 && b >= 0 && a < nAtoms && b < nAtoms) bonds.push({ a, b, order })
  }
  return { atoms, bonds }
}

/** Computed 3D conformer from PubChem. PubChem has no 3D conformer for large or very flexible molecules. */
export async function conformer3d(cid: number): Promise<Molecule> {
  const sdf = await fetchExternal<string>(`${API}/compound/cid/${cid}/record/SDF?record_type=3d`, { ...opts, as: 'text' })
  return parseSdf(sdf)
}
