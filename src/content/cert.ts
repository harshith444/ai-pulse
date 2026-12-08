export interface Domain {
  id: string
  name: string
  weight: number
  simple: string
  learn: string[]
  practice: string
}

/**
 * Claude Certified Architect – Foundations (CCAR-F).
 * Area names and weights as listed by aicertguides.com, which cites Anthropic's Exam Guide v1.0 (July 2026).
 */
export const DOMAINS: Domain[] = [
  {
    id: 'agents',
    name: 'Agentic Architecture & Orchestration',
    weight: 27,
    simple: 'When to use an agent, and how to split big jobs between a lead agent and helpers.',
    learn: [
      'Start simple: one API call or a fixed workflow beats an agent for clear, small tasks.',
      'An agent loop keeps going while the model asks for tools, and stops when it answers.',
      'For big jobs, a lead agent hands parts to helper agents that return short notes.',
      'Plan for mistakes: checks, retries, and a human approval step for risky actions.',
    ],
    practice: 'Build the wardrobe stylist agent in Learn Level 8.',
  },
  {
    id: 'tools',
    name: 'Tool Design & MCP Integration',
    weight: 18,
    simple: 'How Claude uses tools, and how MCP plugs tools and data into any AI app.',
    learn: [
      'A good tool has a clear name, a description saying when to use it, and simple inputs.',
      'MCP servers offer tools (actions), resources (data) and prompts (templates).',
      'When a tool fails, send the error back to Claude so it can recover, do not hide it.',
      'If Claude calls several tools at once, return all results together in one message.',
    ],
    practice: 'Build wardrobe-mcp in Learn Level 9.',
  },
  {
    id: 'code',
    name: 'Claude Code Configuration & Workflows',
    weight: 20,
    simple: 'Setting up Claude Code for a team: memory files, hooks, skills, permissions.',
    learn: [
      'CLAUDE.md holds project rules that every session reads.',
      'Hooks run your own commands automatically at set moments (for example after an edit).',
      'Skills package instructions for a repeatable job; Claude loads them when needed.',
      'Permission modes and allow-lists decide what Claude may run without asking.',
    ],
    practice: 'Add a CLAUDE.md and one hook to this Pulse project.',
  },
  {
    id: 'prompts',
    name: 'Prompt Engineering & Structured Output',
    weight: 20,
    simple: 'Writing clear instructions, and getting clean JSON back every time.',
    learn: [
      'Explain the goal and why it matters; calm, clear instructions beat ALL-CAPS rules.',
      'Give a few varied examples of the output you want.',
      'Structured outputs (a JSON schema) guarantee the shape of the answer.',
      'Ask for only the format you need; do not ask the model to "think out loud" in the answer.',
    ],
    practice: 'Read the prompt in pipeline/fetch.py; it is a real structured-output prompt.',
  },
  {
    id: 'context',
    name: 'Context Management & Reliability',
    weight: 15,
    simple: 'Managing long conversations, saving money with caching, and testing quality.',
    learn: [
      'Long chats: compaction summarizes old turns so the conversation can continue.',
      'Prompt caching reuses the same start of a prompt; anything changing there breaks it.',
      'Evals: a fixed set of test cases tells you if a change made things better or worse.',
      'Handle refusals, rate limits and timeouts with clear fallbacks and retries.',
    ],
    practice: 'Write 10 test cases for the Pulse summaries (Learn Level 10).',
  },
]

export interface Question {
  id: string
  domain: string
  q: string
  options: string[]
  answer: number
  why: string
}

export const QUESTIONS: Question[] = [
  {
    id: 'a1', domain: 'agents',
    q: 'You must read 500 long documents and write one report. What is the best design?',
    options: [
      'One agent reads all 500 documents in a single conversation.',
      'A lead agent splits the documents among helper agents; each returns short notes; the lead writes the report.',
      'Ask the user to paste each document one by one.',
      'Fine-tune a model on the 500 documents first.',
    ],
    answer: 1,
    why: 'Helpers keep each context small and work in parallel. The lead only reads short notes, so it stays focused.',
  },
  {
    id: 'a2', domain: 'agents',
    q: 'Which task should NOT use an agent?',
    options: [
      'Fix a bug that needs reading many files and running tests.',
      'Research a topic across many websites.',
      'Pull the title out of one PDF.',
      'Plan a trip using flight, hotel and weather tools.',
    ],
    answer: 2,
    why: 'A single, clear task is cheaper and more reliable as one API call. Agents are for open-ended, multi-step work.',
  },
  {
    id: 'a3', domain: 'agents',
    q: 'In a hand-written agent loop, when should the loop continue?',
    options: [
      'While the response asks to use a tool (stop reason "tool_use").',
      'For exactly 10 rounds every time.',
      'Until the answer is longer than 1,000 words.',
      'Until the user closes the app.',
    ],
    answer: 0,
    why: 'Run the requested tools, send the results back, and repeat. When the model answers without a tool request, the loop ends.',
  },
  {
    id: 't1', domain: 'tools',
    q: 'Which tool description will help Claude most?',
    options: [
      '"weather"',
      '"Gets weather. IMPORTANT!!! ALWAYS USE!!!"',
      '"Returns today\'s temperature and rain chance for a city. Use it before suggesting outfits. Input: city name."',
      'No description; the name is enough.',
    ],
    answer: 2,
    why: 'Say what it does, when to use it, and what the input means. Shouting does not help the model choose well.',
  },
  {
    id: 't2', domain: 'tools',
    q: 'What can an MCP server offer to an AI app?',
    options: [
      'Only a chat window.',
      'Tools (actions), resources (data) and prompts (templates).',
      'Only model training data.',
      'GPU servers to run the model.',
    ],
    answer: 1,
    why: 'MCP is a standard plug. Servers expose tools, resources and prompts that any MCP client, like Claude, can use.',
  },
  {
    id: 't3', domain: 'tools',
    q: 'Your tool fails because the city name is wrong. What should you send back?',
    options: [
      'Nothing; skip the tool result.',
      'A tool result marked as an error, with a short message like "City not found".',
      'A fake success with made-up weather.',
      'Restart the whole conversation.',
    ],
    answer: 1,
    why: 'An honest error lets Claude fix the input and try again. Hiding or faking results leads to wrong answers.',
  },
  {
    id: 't4', domain: 'tools',
    q: 'Claude asks for 3 tools in one reply. How do you return the results?',
    options: [
      'Three separate user messages, one per result.',
      'All three results together in one user message.',
      'Only the first result.',
      'Merge them into one plain text answer from you.',
    ],
    answer: 1,
    why: 'Return every result in a single message. Splitting them teaches the model to stop making parallel calls.',
  },
  {
    id: 'c1', domain: 'code',
    q: 'Your team wants every Claude Code session in a repo to follow the same coding rules. Where do the rules go?',
    options: ['In each person\'s chat history.', 'In a CLAUDE.md file in the repo.', 'In the README only.', 'In a comment at the top of every file.'],
    answer: 1,
    why: 'Claude Code reads CLAUDE.md at the start of each session, so everyone gets the same rules.',
  },
  {
    id: 'c2', domain: 'code',
    q: 'You want the formatter to run automatically every time Claude edits a file. What do you use?',
    options: ['A hook in the settings.', 'Ask nicely in every prompt.', 'A larger model.', 'A longer CLAUDE.md.'],
    answer: 0,
    why: 'Hooks run your commands automatically at set events, like after a file edit. They do not depend on the model remembering.',
  },
  {
    id: 'c3', domain: 'code',
    q: 'You repeat the same 10-step release process every week. How do you make it reusable?',
    options: ['Copy-paste the steps each time.', 'Package the steps as a skill.', 'Turn off permissions.', 'Write the steps in a commit message.'],
    answer: 1,
    why: 'A skill packages instructions (and helper files) for a repeatable job. Claude loads it when the job comes up.',
  },
  {
    id: 'p1', domain: 'prompts',
    q: 'Your app must always get JSON that matches an exact schema. Best approach?',
    options: [
      'Write "PLEASE RETURN JSON" in capital letters.',
      'Use structured outputs with a JSON schema.',
      'Ask twice and pick the longer answer.',
      'Parse whatever comes back and hope.',
    ],
    answer: 1,
    why: 'Structured outputs constrain the answer to your schema, so the shape is guaranteed instead of hoped for.',
  },
  {
    id: 'p2', domain: 'prompts',
    q: 'Which instruction usually works best with modern Claude models?',
    options: [
      '"NEVER EVER use long sentences!!!"',
      '"Our readers have basic English, so use short sentences and explain any technical word."',
      '"Be good."',
      '"You are the best writer in the world."',
    ],
    answer: 1,
    why: 'Give the goal and the reason. The model then applies the rule sensibly, even in cases you did not list.',
  },
  {
    id: 'p3', domain: 'prompts',
    q: 'You want a specific output style. What helps most?',
    options: ['One example repeated three times.', 'A few varied examples of good output.', 'No examples, ever.', 'A very long list of banned words.'],
    answer: 1,
    why: 'Several different examples show the pattern without making the model copy one example too closely.',
  },
  {
    id: 'x1', domain: 'context',
    q: 'A support chat gets so long it nears the context limit. What helps it continue?',
    options: ['Delete random old messages.', 'Compaction: summarize earlier turns and continue.', 'Start over and forget everything.', 'Switch to a smaller model.'],
    answer: 1,
    why: 'Compaction keeps the important history as a summary, so the conversation can go on without losing the thread.',
  },
  {
    id: 'x2', domain: 'context',
    q: 'Your prompt caching stopped saving money. What is the most likely cause?',
    options: [
      'The current time is inserted at the top of the system prompt.',
      'The user asked a new question at the end.',
      'The answer was short.',
      'You used a newer model.',
    ],
    answer: 0,
    why: 'Caching reuses the exact same start of the prompt. Anything that changes there, like a timestamp, breaks the cache.',
  },
  {
    id: 'x3', domain: 'context',
    q: 'You changed your prompt. How do you know it is really better?',
    options: ['Try one example and trust your feeling.', 'Run an eval: the same test cases, before and after, scored the same way.', 'Ask the model if it is better.', 'Check if the answers got longer.'],
    answer: 1,
    why: 'Evals compare versions fairly on the same cases. One example or a feeling can easily fool you.',
  },
]

export const EXAM_FACTS = [
  ['Questions', '60 (multiple choice and multiple response)'],
  ['Time', '120 minutes'],
  ['Pass mark', '720 on a 100–1,000 scale'],
  ['Fee', '$125 per attempt'],
  ['Where', 'Pearson VUE, online or at a test centre'],
  ['Valid for', '12 months'],
  ['Retakes', 'Wait 14, 30, then 90 days; up to 4 tries a year'],
  ['Booking', 'Anthropic Partner Academy (currently partner companies)'],
]

export const RESOURCES = [
  { label: 'AI Cert Guides: CCAR-F free lessons', url: 'https://aicertguides.com/ccar-f' },
  { label: 'AI Cert Guides: home (diagnostic, glossary)', url: 'https://aicertguides.com/' },
  { label: 'Official: partner certifications', url: 'https://anthropic-partners.skilljar.com/page/partner-certifications' },
  { label: 'Claude API docs', url: 'https://platform.claude.com/docs' },
  { label: 'Claude Code docs', url: 'https://code.claude.com/docs' },
  { label: 'Model Context Protocol', url: 'https://modelcontextprotocol.io' },
  { label: 'Anthropic certification FAQ', url: 'https://anthropic-partners.skilljar.com/page/faq-certifications' },
]
