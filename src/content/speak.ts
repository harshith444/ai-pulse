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

/** Filler Hunt: words marked with * are fillers the player must tap. */
export const FILLER_HUNT = [
  'So* I was, like*, thinking we could, um*, ship it on Friday.',
  'Basically* the model is, you_know*, really* fast at reading invoices.',
  'Yeah* so* the main problem is, actually*, the database.',
  'I just* wanted to, like*, quickly explain the, uh*, new feature.',
  'The results are, honestly*, kind_of* better than, um*, last week.',
  'Okay* so* our team literally* finished the whole project yesterday.',
]

export interface Upgrade { weak: string; sentence: string; options: string[]; best: number; why: string }

/** Word Upgrade: swap a weak phrase for a clear, professional one. */
export const WORD_UPGRADE: Upgrade[] = [
  { weak: 'very big', sentence: 'We have a very big problem with the login page.', options: ['serious', 'biggest big', 'large-ish'], best: 0, why: '"Serious problem" is short and strong. "Very" usually weakens what follows.' },
  { weak: 'I think maybe we should', sentence: 'I think maybe we should test it again.', options: ['Possibly we might', 'I recommend we', 'Maybe I think we'], best: 1, why: '"I recommend" gives a clear opinion and sounds confident.' },
  { weak: 'make the search better', sentence: 'This change will make the search better.', options: ['improve the search', 'more better the search', 'fix up the search'], best: 0, why: 'One precise verb beats two vague words: "will improve the search".' },
  { weak: 'a lot of', sentence: 'A lot of users asked for dark mode.', options: ['Lots and lots of', 'Many', 'A bunch of'], best: 1, why: '"Many users" is simple and professional. "A bunch of" is casual.' },
  { weak: 'very important', sentence: 'Testing is very important before release.', options: ['super important', 'critical', 'really very important'], best: 1, why: '"Critical" says it in one strong word.' },
  { weak: 'fix the problem', sentence: 'We need to fix the problem with payments.', options: ['resolve the issue', 'do the fixing', 'sort out stuff'], best: 0, why: '"Resolve the issue" is the standard professional phrase.' },
  { weak: "I'm not sure but", sentence: "I'm not sure but it will take two weeks.", options: ['I guess maybe', 'My best estimate is', 'Not sure, honestly,'], best: 1, why: 'You can be uncertain and still sound confident: give an estimate.' },
  { weak: 'stuff', sentence: 'I finished the backend stuff yesterday.', options: ['things', 'tasks', 'stuffs'], best: 1, why: 'Name what it is: "backend tasks", "API changes", "tests".' },
  { weak: 'tell me', sentence: 'Tell me if you need anything.', options: ['Let me know', 'Inform to me', 'Say me'], best: 0, why: '"Let me know if you need anything" is the natural, polite form.' },
  { weak: 'do a meeting', sentence: 'Can we do a meeting tomorrow?', options: ['make a meeting', 'meet', 'have meeting'], best: 1, why: '"Can we meet tomorrow?" is shorter and correct.' },
]

/** Say It Clearly: read these aloud; the mic checks how much was understood. */
export const SAY_IT = [
  'I recommend we ship the feature on Friday.',
  'The main risk is the database migration.',
  'I have eleven years of experience in machine learning.',
  'Let me summarize the three key points.',
  'Our model improved accuracy by twelve percent.',
  'Could you share the requirements by Monday?',
  'This agent checks the weather before it picks an outfit.',
  'Retrieval augmented generation answers from your own data.',
]
