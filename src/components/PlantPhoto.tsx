import { useEffect, useState } from 'react'
import { findPhoto, type PlantPhoto as Photo } from '../lib/external/gbif'
import type { Plant } from '../lib/types'
import { cx } from './ui'
import { tr } from '../lib/i18n'

const memory = new Map<number, Photo | null>()

/** Neutral botanical plate shown while loading, offline, or when no openly licensed photo exists. */
function Placeholder({ label }: { label: string }) {
  return (
    <div className="flex h-full w-full flex-col items-center justify-center gap-2 bg-gradient-to-b from-botanical-tint to-ivory-deep text-botanical">
      <svg viewBox="0 0 64 64" className="size-12 opacity-70" aria-hidden>
        <path d="M32 58V26" stroke="currentColor" strokeWidth="2" strokeLinecap="round" fill="none" />
        <path d="M32 38c-12 0-18-8-18-18 12 0 18 8 18 18Z" fill="currentColor" opacity=".55" />
        <path d="M32 28c0-10 6-16 17-16 0 10-6 16-17 16Z" fill="currentColor" opacity=".85" />
        <path d="M32 50c7 0 11-4 11-10-7 0-11 4-11 10Z" fill="currentColor" opacity=".4" />
      </svg>
      <span className="px-3 text-center text-[0.7rem] font-medium text-subtle">{label}</span>
    </div>
  )
}

/**
 * Photograph loaded live from GBIF occurrence media (openly licensed only), always with
 * author, licence and a link to the record. No image is stored in DiNuPharm.
 */
export function PlantPhoto({ plant, className, credit = true, eager }: { plant: Plant; className?: string; credit?: boolean; eager?: boolean }) {
  const key = plant.gbif_key
  const [photo, setPhoto] = useState<Photo | null | undefined>(key ? memory.get(key) : null)
  const [broken, setBroken] = useState(false)
  const [failed, setFailed] = useState(false)

  useEffect(() => {
    setBroken(false)
    setFailed(false)
    if (!key) return setPhoto(null)
    if (memory.has(key)) return setPhoto(memory.get(key))
    let active = true
    setPhoto(undefined)
    findPhoto(key).then(
      (p) => {
        memory.set(key, p)
        if (active) setPhoto(p)
      },
      () => {
        if (!active) return
        setFailed(true)
        setPhoto(null)
      },
    )
    return () => {
      active = false
    }
  }, [key])

  const usable = photo && !broken
  return (
    <figure className={cx('relative overflow-hidden bg-ivory-deep', className)}>
      {photo === undefined ? (
        <div className="skeleton h-full w-full rounded-none" role="status" aria-label={tr('Loading photograph')} />
      ) : usable ? (
        <img
          src={photo.url}
          alt={tr('{0}, photograph from a GBIF occurrence record', plant.latin_name)}
          loading={eager ? 'eager' : 'lazy'}
          decoding="async"
          onError={() => setBroken(true)}
          className="h-full w-full object-cover"
        />
      ) : (
        <Placeholder label={!key ? tr('Photograph not yet linked') : failed || broken ? tr('Photograph could not be loaded from GBIF') : tr('No openly licensed photograph available')} />
      )}
      {usable && credit && (
        <figcaption className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-forest-deep/80 to-transparent px-3 pt-6 pb-2 text-[0.68rem] text-white">
          {tr('Photo:')}{' '}
          <a href={photo.recordUrl} target="_blank" rel="noopener noreferrer" className="font-medium text-white underline decoration-white/40">
            {photo.creator}
          </a>{' '}
          · {photo.license} {tr('· via GBIF')}
        </figcaption>
      )}
    </figure>
  )
}
