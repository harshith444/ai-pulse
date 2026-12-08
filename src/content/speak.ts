/** Words and phrases that weaken spoken English when used too often. */
export const FILLERS = [
  'um', 'uh', 'umm', 'hmm', 'like', 'you know', 'basically', 'actually', 'literally', 'i mean', 'so yeah',
  'yeah', 'okay so', 'kind of', 'sort of', 'and also', 'whatever it is', 'or something',
]

export const HEDGES = [
  "i'm not sure", 'i am not sure', 'maybe', 'i think', 'i guess', 'probably', 'or something', 'kind of',
  'sort of', "i don't know", 'i do not know', 'just', 'a little bit',
]

export interface CoachSession {
  date: string
  topic: string
  scores: { clarity: number; structure: number; fillers: number; confidence: number }
  strengths: string[]
  fix: string[]
  rewrite: { before: string; after: string }
  drill: string
}

/** Sessions reviewed by Claude in chat. New ones are added when you paste a transcript to Claude. */
export const COACH: CoachSession[] = [
  {
    date: '2026-12-07',
    topic: 'Starting level: explaining the AI dashboard idea',
    scores: { clarity: 5, structure: 4, fillers: 4, confidence: 5 },
    strengths: ['Big, clear vision', 'Lots of useful detail', 'Strong motivation'],
    fix: [
      'Too many fillers: "so", "and also", "like", "yeah", "I\'m not sure".',
      'The main point comes late, and ideas repeat.',
      'Hedging ("maybe", "or something") makes you sound unsure.',
      'Very long sentences joined with "and… and… and".',
    ],
    rewrite: {
      before: 'So I wanted to know, like, on a daily basis, just create me a beautiful dashboard, not just a generic tabs like boxes…',
      after: 'I need a daily AI dashboard. It should look premium, not like a basic grid of boxes.',
    },
    drill: 'Point first: say your main point in the first sentence. Then one reason. Then stop.',
  },
]

export interface PointFirst {
  ramble: string
  options: string[]
  best: number
}

export const POINT_FIRST: PointFirst[] = [
  {
    ramble: 'So, like, yesterday I was looking at the logs and, you know, there were some errors and I think maybe the database was slow or something, so yeah, we might need more memory.',
    options: [
      'We need more database memory: yesterday\'s errors came from slow queries.',
      'So basically there were errors yesterday and stuff.',
      'I think maybe possibly the database could be slow.',
    ],
    best: 0,
  },
  {
    ramble: 'Okay so I wanted to talk about, like, the project, and also the timeline, and I\'m not sure but I think we can finish by Friday if, you know, nothing breaks.',
    options: [
      'I\'m not sure about Friday.',
      'We can finish the project by Friday, if nothing breaks.',
      'Okay so the project and the timeline is the topic.',
    ],
    best: 1,
  },
  {
    ramble: 'Basically I have, like, eleven years of experience and I did a lot of things, like data and ML and also some cloud, and yeah, I built some models.',
    options: [
      'I did lots of things, basically.',
      'I have experience in many areas and also cloud.',
      'I\'m an AI/ML engineer with 11 years of experience building models on cloud data platforms.',
    ],
    best: 2,
  },
]

export const PITCH_TOPICS = [
  'Explain what an AI agent is to a friend.',
  'Describe your wardrobe app idea in 30 seconds.',
  'Tell a recruiter what you are best at.',
  'Explain why simple English matters at work.',
]
