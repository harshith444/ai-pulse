# Pulse

**Daily AI news in simple English, plus short games and lessons to keep your skills sharp.**
It is a website you can install on your phone. It updates itself twice a day.

**[Open Pulse](https://harshith444.github.io/ai-pulse/)** · [Set up your own copy](docs/SETUP.md)

![Pulse home screen: the day of the week in giant letters behind a fan of 3D news cards](docs/screenshots/pulse.jpg)

| Daily bites | Learn | Speak | Focus |
| --- | --- | --- | --- |
| ![AI quiz card with the answer explained](docs/screenshots/bites.jpg) | ![Learning path drawn as a metro line](docs/screenshots/learn.jpg) | ![Speaking coach with a topic for today](docs/screenshots/speak.jpg) | ![Color trap attention game](docs/screenshots/focus.jpg) |

## What is inside

| Section | What you get |
| --- | --- |
| **Pulse** | Top AI stories as cards you can swipe. Each one can have a short summary, key points, why it matters, and the meaning of one hard word. Also: projects people built, posts from AI researchers, videos, fast-growing GitHub repos, new models and papers. Stories you have read are hidden. |
| **Daily bites** | AI quiz cards, 10 per round, with the reason for each answer and a source to read more. A bank of 60 questions is built in, and new ones are added by Claude. |
| **Learn** | A 10-level path that builds a wardrobe app. Two levels are ready: *How AI sees photos* and *Build an MCP server*. Also revision cards and an AI dictionary. |
| **Cert** | Practice for the Claude Certified Architect, Foundations exam: study notes, 16 questions, a timed mock and a readiness score. Unofficial, and not connected to Anthropic. |
| **Speak** | A spoken English coach. It finds filler words and long sentences, gives four scores, and has three speaking games. |
| **Focus** | Nine short games and exercises for memory and attention, with a daily streak. |

## Install it on your phone

Open **https://harshith444.github.io/ai-pulse/**, then:

- **iPhone (Safari):** Share → **Add to Home Screen**
- **Android (Chrome):** ⋮ → **Add to Home screen** or **Install app**

After the first visit, the last edition you loaded also opens without internet.

## How it updates itself

```mermaid
flowchart LR
  S[Public news sources] --> F[pipeline/fetch.py<br>collect, remove repeats, rank]
  F --> C[Claude<br>simple-English notes and quiz cards]
  C --> D[public/data<br>today + archive]
  D --> P[GitHub Pages<br>the live site]
```

1. **Twice a day**, GitHub Actions runs `pipeline/fetch.py`. The plan is 6 AM and 6 PM India time, but GitHub often starts scheduled jobs a few hours late.
2. The script collects stories, merges repeats and ranks them.
3. Claude writes the notes. Notes from recent days are reused, so each story is only explained once.
4. The edition is saved in this repo and the site is published.

If Claude is not available, the site still updates. New stories then show plain text from the source.

**Sources:** OpenAI, Google, Google DeepMind, Hugging Face, Microsoft Research and NVIDIA blogs, Simon Willison, The Decoder, Hacker News, Show HN, Product Hunt, GitHub, dev.to, Lobsters, Bluesky and YouTube. Every story links to the original.

### Who writes the notes, and what it costs

| Situation | Writer | Cost |
| --- | --- | --- |
| The optional [Mac helper](docs/SETUP.md#optional-the-mac-helper) ran in the last 36 hours | Claude Code on your Mac, 15 stories per run | Uses your Claude plan, no API charge |
| The helper has not run for 36 hours, or is not installed | Claude Haiku API, morning run only, top 12 new stories + quiz | About 1 cent a day |
| No API key and no helper | Nobody: plain text from the source | Free |

Hosting and the twice-daily job are free for public repositories.

## Run it on your computer

You need [Node.js](https://nodejs.org) 22.12 or newer.

```bash
git clone https://github.com/harshith444/ai-pulse.git
cd ai-pulse
npm install
npm run dev
```

Open the address it prints, usually http://localhost:5173. The latest edition is already in the repo, so you don't need an API key.

To get fresh news, or to run your own copy online, follow **[docs/SETUP.md](docs/SETUP.md)**.

## Project map

| Path | What it does |
| --- | --- |
| `pipeline/fetch.py` | Collects, ranks and explains the news |
| `public/data/` | `latest.json`, `index.json` (list of days) and `archive/` (one file per day) |
| `src/App.tsx` | Page layout, menu, top cards, hiding read stories |
| `src/components/` | The card decks and the sections of the Pulse page |
| `src/pages/` | Learn, Cert, Speak and Focus |
| `src/content/` | Lessons, quiz bank, exam questions and speaking exercises: edit these to change the content |
| `scripts/` | The optional Mac helper and its installer |
| `.github/workflows/daily.yml` | The twice-daily job and publishing |

Built with React, TypeScript, Vite, Three.js (React Three Fiber) and GSAP. The pipeline is Python, with the Anthropic SDK for the notes.

## Privacy

- There are no accounts and no analytics. Streaks, scores, the memory journal and your read list stay in your own browser.
- Photos used in the Learn color demo are not uploaded.
- The mic in **Speak** uses your browser's speech-to-text. Some browsers, including Chrome, send the audio to their own servers to do this.
- Fonts, pictures and videos load from Google, YouTube and the original sites.

## Good to know

- Notes and daily quiz cards are written by AI and can be wrong. Check the original before you rely on something.
- Exam facts come from a community site, so confirm them with Anthropic before you book.
- There is no license file yet, so all rights are reserved. Please ask before reusing the code.
