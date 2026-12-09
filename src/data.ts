export type Tag =
  | 'Model release'
  | 'Open source'
  | 'Tool'
  | 'Agents'
  | 'Research'
  | 'Safety'
  | 'Business'
  | 'Video'

export interface Term {
  word: string
  meaning: string
}

export interface Item {
  id: string
  title: string
  headline: string
  url: string
  source: string
  kind: 'lab' | 'community' | 'repo' | 'model' | 'paper' | 'video' | 'build' | 'post'
  lab: 'openai' | 'anthropic' | 'google' | 'meta' | 'open' | 'other'
  published?: string | null
  summary?: string
  brief?: string
  isNew?: boolean
  idea?: string | null
  author?: string
  handle?: string
  avatar?: string
  reposts?: number
  image?: string | null
  link?: { url: string; title?: string; thumb?: string } | null
  raw?: string
  bullets?: string[]
  why?: string
  term?: Term | null
  tag: Tag
  importance: number
  rank: number
  points?: number
  comments?: number
  discussion?: string
  stars?: number
  starsPerDay?: number
  language?: string
  likes?: number
  downloads?: number
  task?: string
  upvotes?: number
  thumbnail?: string
  videoId?: string
  views?: number
  alsoOn?: { source: string; url: string }[]
}

export interface Issue {
  date: string
  generatedAt: string
  lede: string
  wordOfDay?: { word: string; meaning: string; example: string } | null
  trends: string[]
  stories: Item[]
  repos: Item[]
  models: Item[]
  papers: Item[]
  videos: Item[]
  builds?: Item[]
  bites?: import('./content/bites').Bite[]
  voices?: Item[]
}

export const TAG_COLORS: Record<Tag, string> = {
  'Model release': '#FFB31A',
  'Open source': '#8FE3C8',
  Tool: '#00806E',
  Agents: '#E5177A',
  Research: '#B9A4FF',
  Safety: '#FF4A2E',
  Business: '#FFC2D9',
  Video: '#FF4A2E',
}

/** Text color that reads well on each tag color. */
export const TAG_INK: Record<Tag, string> = {
  'Model release': '#3B0A24',
  'Open source': '#3B0A24',
  Tool: '#FFF3F8',
  Agents: '#FFF3F8',
  Research: '#3B0A24',
  Safety: '#FFF3F8',
  Business: '#3B0A24',
  Video: '#FFF3F8',
}

export const LAB_NAMES: Record<Item['lab'], string> = {
  openai: 'OpenAI',
  anthropic: 'Anthropic',
  google: 'Google',
  meta: 'Meta',
  open: 'Open models',
  other: 'Everyone else',
}

const base = import.meta.env.BASE_URL

export async function loadIssue(date?: string): Promise<Issue> {
  const path = date ? `data/archive/${date}.json` : 'data/latest.json'
  const r = await fetch(`${base}${path}`, { cache: 'no-cache' })
  if (!r.ok) throw new Error(`Could not load ${path} (${r.status})`)
  return r.json()
}

export async function loadDays(): Promise<string[]> {
  try {
    const r = await fetch(`${base}data/index.json`, { cache: 'no-cache' })
    return r.ok ? (await r.json()).days : []
  } catch {
    return []
  }
}

export function ago(iso?: string | null): string {
  if (!iso) return ''
  const h = (Date.now() - new Date(iso).getTime()) / 3.6e6
  if (h < 1) return 'just now'
  if (h < 24) return `${Math.round(h)} h ago`
  const d = Math.round(h / 24)
  return d === 1 ? 'yesterday' : `${d} days ago`
}

export function compact(n?: number): string {
  if (n == null) return ''
  return Intl.NumberFormat('en', { notation: 'compact', maximumFractionDigits: 1 }).format(n)
}

export function longDate(iso: string): { weekday: string; rest: string } {
  const d = new Date(`${iso}T12:00:00`)
  return {
    weekday: d.toLocaleDateString('en', { weekday: 'long' }),
    rest: d.toLocaleDateString('en', { day: 'numeric', month: 'long' }),
  }
}

/** Stable 0..1 pseudo-random number from a string. */
export function seeded(id: string, salt = 0): number {
  let h = 2166136261 ^ salt
  for (let i = 0; i < id.length; i++) h = Math.imul(h ^ id.charCodeAt(i), 16777619)
  return ((h >>> 0) % 10000) / 10000
}
