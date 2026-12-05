import { useEffect, useRef } from 'react'
import * as THREE from 'three'
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js'
import type { Molecule } from '../../lib/external/pubchem'
import { tr } from '../../lib/i18n'

// CPK-style element colours and approximate display radii.
const ELEMENT: Record<string, { color: number; radius: number }> = {
  H: { color: 0xf2f2f2, radius: 0.24 },
  C: { color: 0x3c4a43, radius: 0.38 },
  N: { color: 0x3f6fb5, radius: 0.37 },
  O: { color: 0xc8443a, radius: 0.36 },
  S: { color: 0xd8b33a, radius: 0.45 },
  P: { color: 0xd98b2b, radius: 0.45 },
  Cl: { color: 0x4f9e5a, radius: 0.45 },
  F: { color: 0x7fbf6a, radius: 0.33 },
  Br: { color: 0x8c4a34, radius: 0.48 },
}
const FALLBACK = { color: 0x9a7fb5, radius: 0.42 }

/**
 * Ball-and-stick view of a PubChem 3D conformer. The coordinates come unchanged from
 * PubChem; they are a computed conformer, not a crystal structure.
 */
export default function Molecule3D({ molecule, label }: { molecule: Molecule; label: string }) {
  const mount = useRef<HTMLDivElement>(null)

  useEffect(() => {
    const el = mount.current
    if (!el) return
    const width = el.clientWidth || 320
    const height = el.clientHeight || 320
    const scene = new THREE.Scene()
    const camera = new THREE.PerspectiveCamera(40, width / height, 0.1, 500)
    let renderer: THREE.WebGLRenderer
    try {
      renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true })
    } catch {
      el.textContent = '3D rendering is not available in this browser.'
      return
    }
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2))
    renderer.setSize(width, height)
    el.appendChild(renderer.domElement)

    scene.add(new THREE.AmbientLight(0xffffff, 1.5))
    const key = new THREE.DirectionalLight(0xffffff, 2.2)
    key.position.set(5, 8, 10)
    scene.add(key)
    const fill = new THREE.DirectionalLight(0xd8c99e, 0.8)
    fill.position.set(-6, -4, -8)
    scene.add(fill)

    const group = new THREE.Group()
    const centre = new THREE.Vector3()
    molecule.atoms.forEach((a) => centre.add(new THREE.Vector3(a.x, a.y, a.z)))
    centre.divideScalar(molecule.atoms.length)

    const disposables: { dispose(): void }[] = []
    const sphere = new THREE.SphereGeometry(1, 24, 16)
    disposables.push(sphere)
    const materials = new Map<string, THREE.MeshStandardMaterial>()
    const materialFor = (element: string) => {
      let m = materials.get(element)
      if (!m) {
        m = new THREE.MeshStandardMaterial({ color: (ELEMENT[element] ?? FALLBACK).color, roughness: 0.45, metalness: 0.05 })
        materials.set(element, m)
        disposables.push(m)
      }
      return m
    }
    let extent = 1
    const positions = molecule.atoms.map((a) => {
      const p = new THREE.Vector3(a.x, a.y, a.z).sub(centre)
      extent = Math.max(extent, p.length())
      const mesh = new THREE.Mesh(sphere, materialFor(a.element))
      mesh.scale.setScalar((ELEMENT[a.element] ?? FALLBACK).radius)
      mesh.position.copy(p)
      group.add(mesh)
      return p
    })
    const bondMaterial = new THREE.MeshStandardMaterial({ color: 0x9aa59e, roughness: 0.6 })
    const cylinder = new THREE.CylinderGeometry(1, 1, 1, 12)
    disposables.push(bondMaterial, cylinder)
    const up = new THREE.Vector3(0, 1, 0)
    for (const b of molecule.bonds) {
      const from = positions[b.a]
      const to = positions[b.b]
      const dir = new THREE.Vector3().subVectors(to, from)
      const mesh = new THREE.Mesh(cylinder, bondMaterial)
      mesh.scale.set(b.order > 1 ? 0.13 : 0.085, dir.length(), b.order > 1 ? 0.13 : 0.085)
      mesh.position.copy(from).addScaledVector(dir, 0.5)
      mesh.quaternion.setFromUnitVectors(up, dir.clone().normalize())
      group.add(mesh)
    }
    scene.add(group)
    camera.position.set(0, 0, extent * 3.1 + 4)

    const controls = new OrbitControls(camera, renderer.domElement)
    controls.enableDamping = true
    controls.enablePan = false
    const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches
    controls.autoRotate = !reduced
    controls.autoRotateSpeed = 1.2

    let frame = 0
    const tick = () => {
      controls.update()
      renderer.render(scene, camera)
      frame = requestAnimationFrame(tick)
    }
    tick()
    const stopRotation = () => (controls.autoRotate = false)
    renderer.domElement.addEventListener('pointerdown', stopRotation)

    const observer = new ResizeObserver(() => {
      const w = el.clientWidth
      const h = el.clientHeight
      if (!w || !h) return
      camera.aspect = w / h
      camera.updateProjectionMatrix()
      renderer.setSize(w, h)
    })
    observer.observe(el)

    return () => {
      cancelAnimationFrame(frame)
      observer.disconnect()
      renderer.domElement.removeEventListener('pointerdown', stopRotation)
      controls.dispose()
      disposables.forEach((d) => d.dispose())
      renderer.dispose()
      renderer.domElement.remove()
    }
  }, [molecule])

  return (
    <div
      ref={mount}
      role="img"
      aria-label={tr('Interactive 3D ball-and-stick model of {0}: {1} atoms, {2} bonds. Drag to rotate.', label, molecule.atoms.length, molecule.bonds.length)}
      className="h-full w-full cursor-grab touch-none text-sm text-subtle active:cursor-grabbing"
    />
  )
}
