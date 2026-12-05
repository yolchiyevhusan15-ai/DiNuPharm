import { getLang, tr } from '../lib/i18n'

/** Regions of Uzbekistan keyed by ISO 3166-2 code (matches the geoBoundaries ADM1 layer). */
export interface Region {
  id: string
  name: string
  uz: string
}

const RAW: Region[] = [
  { id: 'UZ-AN', name: 'Andijan', uz: 'Andijon' },
  { id: 'UZ-BU', name: 'Bukhara', uz: 'Buxoro' },
  { id: 'UZ-FA', name: 'Fergana', uz: 'Fargʻona' },
  { id: 'UZ-JI', name: 'Jizzakh', uz: 'Jizzax' },
  { id: 'UZ-QR', name: 'Karakalpakstan', uz: 'Qoraqalpogʻiston' },
  { id: 'UZ-QA', name: 'Kashkadarya', uz: 'Qashqadaryo' },
  { id: 'UZ-XO', name: 'Khorezm', uz: 'Xorazm' },
  { id: 'UZ-NG', name: 'Namangan', uz: 'Namangan' },
  { id: 'UZ-NW', name: 'Navoi', uz: 'Navoiy' },
  { id: 'UZ-SA', name: 'Samarkand', uz: 'Samarqand' },
  { id: 'UZ-SI', name: 'Syrdarya', uz: 'Sirdaryo' },
  { id: 'UZ-SU', name: 'Surkhandarya', uz: 'Surxondaryo' },
  { id: 'UZ-TO', name: 'Tashkent region', uz: 'Toshkent viloyati' },
  { id: 'UZ-TK', name: 'Tashkent city', uz: 'Toshkent shahri' },
]

/** `name` is the display name in the interface language; `uz` always holds the Uzbek name. */
export const REGIONS: Region[] = RAW.map((r) => (getLang() === 'uz' ? { ...r, name: r.uz } : r))

export const REGION_BY_ID = new Map(REGIONS.map((r) => [r.id, r]))
export const regionName = (id: string | null | undefined) => (id ? (REGION_BY_ID.get(id)?.name ?? id) : tr('Region not recorded'))
