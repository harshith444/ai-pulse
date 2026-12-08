# Pulse

Your daily AI news, explained in simple words. Every story is a star in a 3D sky.

Tabs: **Pulse** (live), Learn, Cert, Speak, Focus (coming).

## How it updates by itself

```
GitHub Actions (6 AM + 6 PM India time, in the cloud)
  → pipeline/fetch.py   collects news from lab blogs, Hacker News, GitHub,
                        Hugging Face, papers, YouTube
  → Claude Haiku        rewrites each story in simple English
  → public/data/        saves today's edition + archive
  → GitHub Pages        rebuilds and publishes the site
```

Cost: about $2–4 a month for Claude Haiku. Everything else is free.

## Run on your laptop

```bash
npm install
python3 pipeline/fetch.py   # get fresh news (add ANTHROPIC_API_KEY for summaries)
npm run dev
```

## Files

| Path | What it does |
| --- | --- |
| `pipeline/fetch.py` | Collects, ranks and explains the news. Python, no extra packages. |
| `pipeline/editorial.json` | Hand-written notes for one day. Used only when its date matches. |
| `public/data/` | `latest.json`, `index.json`, and `archive/YYYY-MM-DD.json`. |
| `src/components/Sky.tsx` | The 3D star sky (React Three Fiber). |
| `src/components/Sections.tsx` | Top five, word of the day, videos, repos, models, papers. |
| `src/styles.css` | All styles and design tokens. |
| `.github/workflows/daily.yml` | The cloud robot. |
