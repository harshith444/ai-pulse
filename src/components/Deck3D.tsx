import { Canvas, useFrame, useThree } from '@react-three/fiber'
import { RoundedBox } from '@react-three/drei'
import { useEffect, useMemo, useRef, useState } from 'react'
import * as THREE from 'three'
import { TAG_COLORS, TAG_INK, seeded, type Item } from '../data'

const W = 2.1
const H = 2.9
const PX = 360 // texture pixels per world unit

/* ---------------------------------------------------------- card face texture */

function wrap(ctx: CanvasRenderingContext2D, text: string, maxW: number): string[] {
  const words = text.split(' ')
  const lines: string[] = []
  let line = ''
  for (const w of words) {
    const test = line ? `${line} ${w}` : w
    if (ctx.measureText(test).width > maxW && line) {
      lines.push(line)
      line = w
    } else line = test
  }
  if (line) lines.push(line)
  return lines
}

function cardTexture(item: Item, rank: number, scale: number): THREE.CanvasTexture {
  const w = Math.round(W * PX)
  const h = Math.round(H * PX)
  const c = document.createElement('canvas')
  c.width = Math.round(w * scale) // smaller texture on phones = less graphics memory
  c.height = Math.round(h * scale)
  const g = c.getContext('2d')! as CanvasRenderingContext2D & { fontStretch?: string; letterSpacing?: string }
  g.scale(scale, scale)
  const color = TAG_COLORS[item.tag]
  const ink = TAG_INK[item.tag]
  const pad = 54

  g.fillStyle = '#FFF3F8'
  g.fillRect(0, 0, w, h)

  // colored top block
  const blockH = h * 0.36
  g.fillStyle = color
  g.fillRect(0, 0, w, blockH)

  // rank numeral
  g.fillStyle = ink
  g.fontStretch = 'ultra-expanded'
  g.font = `900 230px Archivo`
  g.textBaseline = 'alphabetic'
  g.fillText(String(rank), pad - 8, blockH - 36)

  // tag label
  g.fontStretch = 'normal'
  g.font = `700 38px 'Atkinson Hyperlegible Next', sans-serif`
  g.textAlign = 'right'
  g.fillText(item.tag, w - pad, pad + 30)
  g.textAlign = 'left'

  // importance pips
  for (let i = 0; i < 10; i++) {
    g.globalAlpha = i < item.importance ? 1 : 0.25
    g.fillRect(w - pad - (10 - i) * 22 + 6, pad + 58, 14, 26)
  }
  g.globalAlpha = 1

  // headline
  g.fillStyle = '#3B0A24'
  g.fontStretch = 'semi-expanded'
  let size = 76
  let lines: string[] = []
  for (; size >= 48; size -= 4) {
    g.font = `800 ${size}px Archivo`
    lines = wrap(g, item.headline, w - pad * 2)
    if (lines.length * size * 1.04 < h - blockH - 190) break
  }
  lines.forEach((l, i) => g.fillText(l, pad, blockH + 70 + size * 0.85 + i * size * 1.04))

  // footer
  g.fontStretch = 'normal'
  g.font = `400 34px 'Atkinson Hyperlegible Next', sans-serif`
  g.fillStyle = 'rgba(59,10,36,0.6)'
  g.fillText(item.source, pad, h - pad)
  g.textAlign = 'right'
  g.fillStyle = '#E5177A'
  g.font = `700 34px 'Atkinson Hyperlegible Next', sans-serif`
  g.fillText('Tap to read', w - pad, h - pad)

  const t = new THREE.CanvasTexture(c)
  t.colorSpace = THREE.SRGBColorSpace
  t.anisotropy = 4
  return t
}

function shadowTexture(): THREE.CanvasTexture {
  const c = document.createElement('canvas')
  c.width = c.height = 128
  const g = c.getContext('2d')!
  const grd = g.createRadialGradient(64, 64, 10, 64, 64, 64)
  grd.addColorStop(0, 'rgba(59,10,36,0.55)')
  grd.addColorStop(1, 'rgba(59,10,36,0)')
  g.fillStyle = grd
  g.fillRect(0, 0, 128, 128)
  return new THREE.CanvasTexture(c)
}

/* ---------------------------------------------------------- one card */

interface Slot { x: number; y: number; rz: number; z: number }

function Card({ item, rank, slot, order, shadow, hovered, dimmed, setHover, onSelect, reduced, texScale }: {
  item: Item
  rank: number
  slot: Slot
  order: number
  shadow: THREE.Texture
  hovered: boolean
  dimmed: boolean
  setHover: (id: string | null) => void
  onSelect: (i: Item) => void
  reduced: boolean
  texScale: number
}) {
  const ref = useRef<THREE.Group>(null)
  const tex = useMemo(() => cardTexture(item, rank, texScale), [item, rank, texScale])
  useEffect(() => () => tex.dispose(), [tex])
  const phase = seeded(item.id, 7) * 6
  const spin0 = (seeded(item.id, 8) - 0.5) * 1.6
  const delay = 0.35 + order * 0.11

  useFrame(({ clock }) => {
    const g = ref.current
    if (!g) return
    const t = clock.elapsedTime
    const k = reduced ? 1 : THREE.MathUtils.smoothstep(t, delay, delay + 1.0)
    const scroll = Math.min(window.scrollY / window.innerHeight, 1.2)
    const spread = 1 + scroll * 0.5
    const float = reduced ? 0 : Math.sin(t * 0.9 + phase) * 0.05
    const lift = hovered ? 0.7 : dimmed ? -0.25 : 0
    const tx = slot.x * spread
    const ty = THREE.MathUtils.lerp(-7, slot.y + float + lift + scroll * 1.2 * (1 - Math.abs(slot.x) * 0.1), k)
    const tz = slot.z + (hovered ? 1.6 : dimmed ? -0.8 : 0)
    const trz = THREE.MathUtils.lerp(spin0, hovered ? slot.rz * 0.3 : slot.rz * spread, k)
    g.position.x = THREE.MathUtils.lerp(g.position.x, tx, 0.12)
    g.position.y = THREE.MathUtils.lerp(g.position.y, ty, 0.12)
    g.position.z = THREE.MathUtils.lerp(g.position.z, tz, 0.12)
    g.rotation.z = THREE.MathUtils.lerp(g.rotation.z, trz, 0.12)
    const s = hovered ? 1.12 : dimmed ? 0.93 : 1
    g.scale.setScalar(THREE.MathUtils.lerp(g.scale.x, s, 0.15))
  })

  return (
    <group
      ref={ref}
      position={[slot.x, -7, slot.z]}
      onPointerOver={(e) => { e.stopPropagation(); setHover(item.id); document.body.dataset.cursor = 'Read' }}
      onPointerOut={() => { setHover(null); delete document.body.dataset.cursor }}
      onClick={(e) => { e.stopPropagation(); onSelect(item) }}
    >
      <mesh position={[0.18, -0.26, -0.35]} scale={[W * 1.5, H * 1.35, 1]}>
        <planeGeometry />
        <meshBasicMaterial map={shadow} transparent depthWrite={false} opacity={hovered ? 0.9 : 0.6} />
      </mesh>
      <RoundedBox args={[W, H, 0.05]} radius={0.1} smoothness={4}>
        <meshStandardMaterial color="#FFF3F8" roughness={0.55} />
      </RoundedBox>
      <mesh position={[0, 0, 0.0265]}>
        <planeGeometry args={[W - 0.12, H - 0.12]} />
        <meshBasicMaterial map={tex} toneMapped={false} />
      </mesh>
    </group>
  )
}

/* ---------------------------------------------------------- scene */

function Tilt({ children, reduced }: { children: React.ReactNode; reduced: boolean }) {
  const ref = useRef<THREE.Group>(null)
  const { pointer } = useThree()
  useFrame(() => {
    const g = ref.current
    if (!g || reduced) return
    g.rotation.y = THREE.MathUtils.lerp(g.rotation.y, pointer.x * 0.22, 0.06)
    g.rotation.x = THREE.MathUtils.lerp(g.rotation.x, -pointer.y * 0.14, 0.06)
  })
  return <group ref={ref} position={[0, 0.35, 0]}>{children}</group>
}

function Cam() {
  const { camera, size } = useThree()
  useEffect(() => {
    const narrow = size.width < 700
    camera.position.set(0, narrow ? -1.2 : -0.9, narrow ? 17 : 13.5)
    camera.lookAt(0, 0, 0)
  }, [camera, size.width])
  return null
}

export default function Deck3D({ items, onSelect, reduced, active, onLost }: {
  items: Item[]
  onSelect: (i: Item) => void
  reduced: boolean
  active: boolean // false when the hero is off screen: stop drawing to save battery and memory
  onLost: () => void // graphics memory ran out: switch to the flat deck
}) {
  const [ready, setReady] = useState(false)
  const [hover, setHover] = useState<string | null>(null)
  const shadow = useMemo(shadowTexture, [])
  useEffect(() => () => shadow.dispose(), [shadow])
  const small = typeof window !== 'undefined' && window.innerWidth < 700
  const texScale = small ? 0.6 : 1

  useEffect(() => {
    Promise.all([
      document.fonts.load('900 80px Archivo'),
      document.fonts.load('800 60px Archivo'),
      document.fonts.load("700 30px 'Atkinson Hyperlegible Next'"),
      document.fonts.load("400 30px 'Atkinson Hyperlegible Next'"),
    ]).finally(() => setReady(true))
  }, [])

  const cards = items.slice(0, 7)
  // rank 1 sits in the middle, the rest fan out left and right
  const n = cards.length
  const seats = cards.map((_, i) => (i === 0 ? 0 : i % 2 ? -Math.ceil(i / 2) : Math.ceil(i / 2)))

  return (
    <Canvas
      camera={{ fov: 34, position: [0, -0.3, 10.5] }}
      dpr={small ? [1, 1.5] : [1, 2]}
      frameloop={active ? 'always' : 'never'}
      gl={{ antialias: !small, alpha: true, powerPreference: small ? 'low-power' : 'default' }}
      onCreated={({ gl }) => {
        gl.domElement.addEventListener('webglcontextlost', (e) => { e.preventDefault(); onLost() }, { once: true })
      }}
      aria-hidden
    >
      <Cam />
      <ambientLight intensity={1.6} />
      <directionalLight position={[3, 5, 6]} intensity={1.4} />
      <Tilt reduced={reduced}>
        {ready && cards.map((item, i) => {
          const d = seats[i]
          const slot = { x: d * 1.32, y: -Math.abs(d) * Math.abs(d) * 0.1 - 0.15, rz: -d * 0.085, z: (n - i) * 0.06 }
          return (
            <Card
              key={item.id}
              item={item}
              rank={i + 1}
              slot={slot}
              order={n - 1 - i}
              shadow={shadow}
              hovered={hover === item.id}
              dimmed={!!hover && hover !== item.id}
              setHover={setHover}
              onSelect={onSelect}
              reduced={reduced}
              texScale={texScale}
            />
          )
        })}
      </Tilt>
    </Canvas>
  )
}
