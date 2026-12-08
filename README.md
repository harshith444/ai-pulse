# Pulse

Your daily AI news, explained in simple words. Every story is a star in a 3D sky.

Sections: **Pulse** (live), Learn, Cert, Speak, Focus (coming). Past 3+ days are kept in the archive.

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

## Useful commands

```bash
python3 pipeline/fetch.py                     # today's edition
python3 pipeline/fetch.py --date=2026-12-06   # rebuild a past day for the archive
python3 pipeline/fetch.py --reapply           # re-apply pipeline/editorial.json without fetching
```

Sources: lab blogs, Hacker News, Show HN, Product Hunt (AI), Hugging Face (models, Spaces, papers),
GitHub, dev.to, Lobsters, Bluesky (AI researchers and builders) and YouTube.
X posts are ready but OFF: add an `APIFY_TOKEN` secret to turn them on. Spending is locked to one run a day,
$0.03 per run and $1.50 per month (see `pipeline/apify_budget.json`). LinkedIn and Instagram are not used.

## Files

| Path | What it does |
| --- | --- |
| `pipeline/fetch.py` | Collects, ranks and explains the news. Python, no extra packages. |
| `pipeline/editorial.json` | Hand-written notes for one day. Used only when its date matches. |
| `public/data/` | `latest.json`, `index.json`, and `archive/YYYY-MM-DD.json`. |
| `src/components/Deck3D.tsx` | The 3D card deck in the hero (React Three Fiber). |
| `src/components/Sections.tsx` | Swipe deck, people are building, word of the day, videos, GitHub race, lab, everything else. |
| `src/styles.css` | All styles and design tokens. |
| `.github/workflows/daily.yml` | The cloud robot. |
