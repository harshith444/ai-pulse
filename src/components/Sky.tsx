import { Canvas, useFrame, useThree } from '@react-three/fiber'
import { Html, Line } from '@react-three/drei'
import React, { useMemo, useRef, useState } from 'react'
import * as THREE from 'three'
import { SKY_TAGS, TAG_COLORS, seeded, type Item } from '../data'

interface Star {
  item: Item
  pos: THREE.Vector3
  size: number
  color: string
  order: number
}

function glowTexture() {
  const c = document.createElement('canvas')
  c.width = c.height = 128
  const g = c.getContext('2d')!
  const grd = g.createRadialGradient(64, 64, 0, 64, 64, 64)
  grd.addColorStop(0, 'rgba(255,255,255,1)')
  grd.addColorStop(0.12, 'rgba(255,255,255,0.85)')
  grd.addColorStop(0.35, 'rgba(255,255,255,0.22)')
  grd.addColorStop(1, 'rgba(255,255,255,0)')
  g.fillStyle = grd
  g.fillRect(0, 0, 128, 128)
  const t = new THREE.CanvasTexture(c)
  t.colorSpace = THREE.SRGBColorSpace
  return t
}

function layout(items: Item[]): Star[] {
  const sorted = [...items].sort((a, b) => b.importance - a.importance || b.rank - a.rank)
  return sorted.map((item, order) => {
    const ti = Math.max(0, SKY_TAGS.indexOf(item.tag))
    const sector = (ti / SKY_TAGS.length) * Math.PI * 2
    const angle = sector + (seeded(item.id, 1) - 0.5) * 0.75
    const radius = 0.6 + (10 - item.importance) * 0.48 + seeded(item.id, 2) * 0.7
    const pos = new THREE.Vector3(
      Math.cos(angle) * radius * 1.45,
      Math.sin(angle) * radius * 0.82,
      (seeded(item.id, 3) - 0.5) * 3,
    )
    return { item, pos, size: 0.22 + item.importance * 0.075, color: TAG_COLORS[item.tag] ?? '#fff', order }
  })
}

function Dust({ count = 2200 }) {
  const ref = useRef<THREE.Points>(null)
  const geo = useMemo(() => {
    const p = new Float32Array(count * 3)
    for (let i = 0; i < count; i++) {
      const r = 4 + Math.random() * 16
      const a = Math.random() * Math.PI * 2
      p[i * 3] = Math.cos(a) * r
      p[i * 3 + 1] = (Math.random() - 0.5) * 14
      p[i * 3 + 2] = Math.sin(a) * r - 6
    }
    const g = new THREE.BufferGeometry()
    g.setAttribute('position', new THREE.BufferAttribute(p, 3))
    return g
  }, [count])
  useFrame((_, d) => {
    if (ref.current) ref.current.rotation.y += d * 0.008
  })
  return (
    <points ref={ref} geometry={geo}>
      <pointsMaterial size={0.035} color="#C9C3FF" transparent opacity={0.55} sizeAttenuation depthWrite={false} />
    </points>
  )
}

function StarSprite({ star, tex, hovered, dimmed, onHover, onSelect, reduced }: {
  star: Star
  tex: THREE.Texture
  hovered: boolean
  dimmed: boolean
  onHover: (id: string | null) => void
  onSelect: (item: Item) => void
  reduced: boolean
}) {
  const ref = useRef<THREE.Sprite>(null)
  const delay = 0.5 + star.order * 0.07
  const phase = seeded(star.item.id, 4) * 10
  useFrame(({ clock }) => {
    const s = ref.current
    if (!s) return
    const t = clock.elapsedTime
    const born = reduced ? 1 : THREE.MathUtils.smoothstep(t, delay, delay + 0.9)
    const twinkle = reduced ? 1 : 1 + Math.sin(t * 1.6 + phase) * 0.06
    const target = star.size * born * twinkle * (hovered ? 1.45 : 1)
    s.scale.setScalar(THREE.MathUtils.lerp(s.scale.x, target, 0.2))
    const mat = s.material as THREE.SpriteMaterial
    mat.opacity = THREE.MathUtils.lerp(mat.opacity, dimmed ? 0.25 : 1, 0.12)
  })
  return (
    <group position={star.pos}>
      <sprite
        ref={ref}
        scale={0.0001}
        onPointerOver={(e) => { e.stopPropagation(); onHover(star.item.id); document.body.style.cursor = 'pointer' }}
        onPointerOut={() => { onHover(null); document.body.style.cursor = '' }}
        onClick={(e) => { e.stopPropagation(); onSelect(star.item) }}
      >
        <spriteMaterial map={tex} color={star.color} blending={THREE.AdditiveBlending} depthWrite={false} transparent />
      </sprite>
      {hovered && (
        <Html center position={[0, star.size * 0.9, 0]} style={{ pointerEvents: 'none' }} zIndexRange={[20, 0]}>
          <div className="sky-label">
            <span className="sky-label-tag" style={{ color: star.color }}>{star.item.tag}</span>
            {star.item.headline}
          </div>
        </Html>
      )}
    </group>
  )
}

function Rig({ reduced }: { reduced: boolean }) {
  const { camera, pointer, size } = useThree()
  const narrow = size.width < 700
  useFrame(({ clock }) => {
    const z = narrow ? 12.5 : 9
    const px = reduced ? 0 : pointer.x * 0.9
    const py = reduced ? 0 : pointer.y * 0.5
    const intro = reduced ? 1 : THREE.MathUtils.smoothstep(clock.elapsedTime, 0, 2.6)
    camera.position.x = THREE.MathUtils.lerp(camera.position.x, px, 0.04)
    camera.position.y = THREE.MathUtils.lerp(camera.position.y, py, 0.04)
    camera.position.z = THREE.MathUtils.lerp(z + 6, z, intro)
    camera.lookAt(0, 0, 0)
  })
  return null
}

function Spin({ target, paused }: { target: React.RefObject<THREE.Group | null>; paused: boolean }) {
  useFrame((_, d) => {
    if (target.current && !paused) target.current.rotation.z += d * 0.012
  })
  return null
}

/** On wide screens, push the sky right so the headline has clear space. */
function Offset({ children }: { children: React.ReactNode }) {
  const { size } = useThree()
  const x = size.width > 1000 ? 2.6 : size.width > 700 ? 1.4 : 0
  const y = size.width > 700 ? 0.05 : 1.2
  return <group position={[x, y, 0]}>{children}</group>
}

function Constellations({ stars, focusLab }: { stars: Star[]; focusLab: string | null }) {
  const groups = useMemo(() => {
    const by: Record<string, THREE.Vector3[]> = {}
    for (const s of stars) {
      if (s.item.lab === 'other') continue
      ;(by[s.item.lab] ??= []).push(s.pos)
    }
    return Object.entries(by).filter(([, pts]) => pts.length > 1)
  }, [stars])
  return (
    <>
      {groups.map(([lab, pts]) => (
        <Line
          key={lab}
          points={pts}
          color="#C9C3FF"
          lineWidth={1}
          transparent
          opacity={focusLab === lab ? 0.75 : 0.16}
          dashed={false}
        />
      ))}
    </>
  )
}

export default function Sky({ items, onSelect, reduced }: {
  items: Item[]
  onSelect: (item: Item) => void
  reduced: boolean
}) {
  const stars = useMemo(() => layout(items), [items])
  const tex = useMemo(glowTexture, [])
  const [hover, setHover] = useState<string | null>(null)
  const hoveredStar = stars.find((s) => s.item.id === hover)
  const focusLab = hoveredStar?.item.lab ?? null
  const spin = useRef<THREE.Group>(null)

  return (
    <Canvas
      camera={{ position: [0, 0, 15], fov: 50 }}
      dpr={[1, 2]}
      gl={{ antialias: true, alpha: true }}
      onPointerMissed={() => setHover(null)}
      aria-hidden
    >
      <Rig reduced={reduced} />
      <Spin target={spin} paused={reduced || !!hover} />
      <Dust />
      <Offset>
      <group ref={spin}>
        <Constellations stars={stars} focusLab={focusLab} />
        {stars.map((s) => (
          <StarSprite
            key={s.item.id}
            star={s}
            tex={tex}
            hovered={hover === s.item.id}
            dimmed={!!focusLab && s.item.lab !== focusLab && hover !== s.item.id}
            onHover={setHover}
            onSelect={onSelect}
            reduced={reduced}
          />
        ))}
      </group>
      </Offset>
    </Canvas>
  )
}
