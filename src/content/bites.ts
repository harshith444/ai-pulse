export type BiteType = 'fact' | 'how' | 'guess' | 'myth'

export interface Bite {
  id: string
  type: BiteType
  hook: string // the curiosity line, shown big
  body: string // the simple explanation, shown after the reveal (or straight away for facts)
  big?: string // a big number or word for 'fact' cards
  steps?: string[] // 'how' cards: 3 tiny steps
  options?: string[] // 'guess' cards
  answer?: number // 'guess': index of the right option
  isMyth?: boolean // 'myth': true if the statement is a myth
  storyId?: string | null // links a news bite to the story it came from
}

/** Timeless bites, checked by hand. Two of these join the day's news bites, rotating by date. */
export const EVERGREEN: Bite[] = [
  {
    id: 'e-next-word', type: 'guess',
    hook: 'How does ChatGPT write a sentence?',
    options: ['It plans the whole answer, then types it', 'One small piece at a time, always guessing the next one', 'It copies a matching answer from the internet'],
    answer: 1,
    body: 'A language model predicts the next small piece of text (a token), adds it, then predicts the next one again. A full answer is thousands of these guesses in a row.',
  },
  {
    id: 'e-tokens', type: 'fact', big: '¾',
    hook: 'AI does not read words. It reads tokens.',
    body: 'A token is a piece of a word. In English, one token is about three quarters of a word, so 100 words ≈ 130 tokens. AI companies charge by the token.',
  },
  {
    id: 'e-pixels', type: 'how',
    hook: 'How a photo becomes something AI understands',
    steps: ['The photo is split into tiny squares (pixels)', 'Each pixel becomes 3 numbers: red, green, blue', 'The model finds patterns in those numbers: edges, shapes, colors'],
    body: 'The computer never "sees" a shirt. It only sees numbers, and learns which number patterns mean "shirt".',
  },
  {
    id: 'e-search', type: 'myth', isMyth: true,
    hook: 'AI models search the internet every time they answer.',
    body: 'Myth. A model answers from what it learned in training, up to a cut-off date. It only searches the web if the app gives it a search tool.',
  },
  {
    id: 'e-temperature', type: 'fact', big: '0 → 1',
    hook: '"Temperature" is the creativity knob.',
    body: 'Low temperature makes the model pick the most likely next word, so answers are steady and repeatable. Higher temperature lets it pick less likely words, so answers get more varied.',
  },
  {
    id: 'e-embeddings', type: 'how',
    hook: 'How an app finds "shirts like this one"',
    steps: ['Turn each shirt photo into a list of numbers (an embedding)', 'Similar shirts get similar numbers', 'Find the stored lists closest to your shirt\'s list'],
    body: 'This is how "more like this" works in shopping apps, and how your wardrobe app will find matching clothes.',
  },
  {
    id: 'e-gpt', type: 'guess',
    hook: 'What does GPT stand for?',
    options: ['General Purpose Technology', 'Generative Pre-trained Transformer', 'Global Prediction Tool'],
    answer: 1,
    body: 'Generative: it creates text. Pre-trained: it learned from huge amounts of text first. Transformer: the type of neural network inside.',
  },
  {
    id: 'e-2017', type: 'fact', big: '2017',
    hook: 'Almost every chatbot today comes from one 2017 paper.',
    body: 'Google researchers published "Attention Is All You Need", which introduced the Transformer. GPT, Claude, Gemini and Llama are all built on this idea.',
  },
  {
    id: 'e-memory', type: 'myth', isMyth: true,
    hook: 'A chatbot remembers everything you ever told it.',
    body: 'Myth. A model only "sees" the current conversation (its context window). Some apps add a memory feature on top, but the model itself does not learn from your chat.',
  },
  {
    id: 'e-rag', type: 'how',
    hook: 'How RAG makes AI answer from your own data',
    steps: ['Search your documents for the parts that match the question', 'Paste the best parts into the prompt', 'The model answers using only those parts'],
    body: 'RAG = Retrieval-Augmented Generation. It is how company chatbots answer about their own products without retraining the model.',
  },
  {
    id: 'e-hallucination', type: 'fact', big: '?!',
    hook: 'AI can be confidently wrong. It is called hallucination.',
    body: 'A model writes text that sounds likely, not text it has checked. Giving it sources and asking it to quote them makes answers much more reliable.',
  },
  {
    id: 'e-io-price', type: 'guess',
    hook: 'For AI models, which costs more per token?',
    options: ['Reading your prompt', 'Writing the answer', 'They always cost the same'],
    answer: 1,
    body: 'Writing (output) costs more. For example, Claude Haiku 5.5 charges $0.10 per million tokens read but $0.50 per million written, five times more.',
  },
  {
    id: 'e-agent', type: 'how',
    hook: 'How an AI agent gets a job done',
    steps: ['Think: what is the next step?', 'Act: use a tool (search, code, calendar…)', 'Look at the result, then repeat until done'],
    body: 'That loop of think → act → check is the whole idea. Better tools and better checks make better agents.',
  },
  {
    id: 'e-mcp', type: 'fact', big: 'USB-C',
    hook: 'MCP is like USB-C for AI tools.',
    body: 'Before MCP, every app needed its own custom connection to every tool. With one standard plug, any MCP tool works with any MCP app, like Claude.',
  },
  {
    id: 'e-small', type: 'myth', isMyth: true,
    hook: 'You need a giant GPU to run any AI model.',
    body: 'Myth. Small open models run on a normal laptop, and some even on phones. Big frontier models still need data centers.',
  },
  {
    id: 'e-quantize', type: 'fact', big: '16 → 4',
    hook: 'You can shrink an AI model to a quarter of its size.',
    body: 'Quantization stores each of the model\'s numbers with fewer bits, for example 4 instead of 16. The model gets about 4× smaller and faster, with a small loss in quality.',
  },
]

/**
 * Pick the bites to show: new AI-knowledge cards from the robot first, then the timeless bank.
 * Anything already seen on this phone is skipped, so cards never repeat.
 */
export function todaysBites(fresh: Bite[] | undefined, date: string, seen: Set<string>): Bite[] {
  const day = Math.floor(new Date(`${date}T12:00:00Z`).getTime() / 86400000)
  const pick = (fresh ?? []).filter((b) => !seen.has(b.id)).slice(0, 5)
  const rotated = [...EVERGREEN.slice((day * 2) % EVERGREEN.length), ...EVERGREEN.slice(0, (day * 2) % EVERGREEN.length)]
  for (const b of rotated) {
    if (pick.length >= 5) break
    if (!seen.has(b.id)) pick.push(b)
  }
  const firstGuess = pick.findIndex((b) => b.type === 'guess')
  if (firstGuess > 0) pick.unshift(...pick.splice(firstGuess, 1))
  return pick
}
