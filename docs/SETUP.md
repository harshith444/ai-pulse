# Set up your own Pulse

This guide takes you from nothing to your own live site. It takes about 15 minutes.

- [1. Put your copy online](#1-put-your-copy-online)
- [2. Add simple-English notes](#2-add-simple-english-notes)
- [3. Get news on your computer](#3-get-news-on-your-computer)
- [Optional: the Mac helper](#optional-the-mac-helper)
- [Optional: posts from X](#optional-posts-from-x)
- [Change the content](#change-the-content)
- [Settings](#settings)
- [When something goes wrong](#when-something-goes-wrong)

## 1. Put your copy online

You need a free [GitHub](https://github.com) account.

1. On the [repo page](https://github.com/harshith444/ai-pulse), click **Fork**. Keep the fork **public**: GitHub Pages needs that on the free plan.
2. In your fork, open **Settings → Pages**. Under **Source**, choose **GitHub Actions**.
3. Open the **Actions** tab and click the button that enables workflows. GitHub turns them off in new forks.
4. Still in **Actions**, open **Daily Pulse**. If GitHub says the schedule is disabled, click **Enable workflow**.
5. Click **Run workflow → Run workflow**.

After 1 to 3 minutes your site is live at `https://YOUR-NAME.github.io/ai-pulse/`.

It now updates twice a day. To change the times, edit the two `cron` lines in `.github/workflows/daily.yml`. They use UTC.

## 2. Add simple-English notes

Without this step, new stories show plain text from the source. With it, Claude Haiku explains the top stories and writes new quiz cards, for about 1 cent a day.

1. Create an account at [console.anthropic.com](https://console.anthropic.com) and add a small amount of credit.
2. Set a low monthly spending limit there, for example $3.
3. Create an API key and copy it.
4. In your fork, open **Settings → Secrets and variables → Actions → New repository secret**. Name it `ANTHROPIC_API_KEY` and paste the key as the value.
5. Test it: **Actions → Daily Pulse → Run workflow**, type `full` in the box, and run it. `full` explains every new story once and costs about 3 cents.

**Never put the key in a file or a commit.** If you do, delete the key in the Anthropic console and create a new one.

## 3. Get news on your computer

You need Python 3.10 or newer. Collecting the news needs no extra packages:

```bash
python3 pipeline/fetch.py
```

This updates the files in `public/data/`. Then run `npm run dev` to see the result.

To also write Claude notes on your computer, install the SDK and set your key first. This uses paid credit:

```bash
pip install anthropic
export ANTHROPIC_API_KEY="your-key"
PULSE_AI=full python3 pipeline/fetch.py
```

More commands:

| Command | What it does |
| --- | --- |
| `python3 pipeline/fetch.py --date=2026-12-06` | Rebuilds a past day. Some sources only offer recent items, so old days have fewer stories. |
| `python3 pipeline/fetch.py --reapply` | Applies the notes in `pipeline/editorial.json` without collecting news again |
| `npm run build` | Checks the code and builds the site into `dist/` |

The online job also saves new editions to GitHub, so run `git pull` before you start editing.

## Optional: the Mac helper

The helper uses your own Claude plan to write notes, so the paid API is rarely needed. It works in the background while your Mac is on.

**What it does:** it wakes up every 30 minutes, but refreshes at most once every 3 hours. A refresh takes a few minutes: it collects the news, asks Claude Code to explain the top 15 new stories, and pushes the edition to GitHub. Claude Code is pre-approved only to read and write files during this step.

**You need:**

- a Mac with [Homebrew](https://brew.sh)
- a paid Claude plan and [Claude Code](https://code.claude.com/docs), logged in from the terminal
- the GitHub tool, logged in with an account that can push to the repo:

```bash
brew install git gh python
```

```bash
gh auth login
```

**Install or update it**, from your copy of the repo:

```bash
bash scripts/install-laptop-helper.sh
```

**See what it is doing:**

```bash
tail -20 ~/Library/Logs/pulse-refresh.log
```

**Remove it:**

```bash
bash scripts/install-laptop-helper.sh --remove
```

The helper works in its own folder, `~/.pulse/ai-pulse`. Don't edit files there: every run resets that folder to match GitHub.

## Optional: posts from X

This is off by default. To turn it on, add a repository secret named `APIFY_TOKEN` with a key from [Apify](https://apify.com).

The script makes one paid run a day, with a limit of $0.03 per run and $1.50 per month. Scraping can break X's rules, so read them and decide for yourself first.

## Change the content

| To change | Edit |
| --- | --- |
| News sources | `LAB_FEEDS`, `YOUTUBE` and `BLUESKY_PEOPLE` in `pipeline/fetch.py` |
| How Claude writes | `PROMPT` (notes) and `BITES_PROMPT` (quiz cards) in `pipeline/fetch.py` |
| Built-in quiz questions | `src/content/bites.ts` |
| Learning path and dictionary | `src/content/learn.ts` |
| Exam notes and questions | `src/content/cert.ts` |
| Speaking exercises and coach notes | `src/content/speak.ts` (the coach notes there are the owner's: replace them with yours) |
| Colors and fonts | the top of `src/styles.css` |

Push to `main` and the site rebuilds itself.

## Settings

| Name | Where | What it does |
| --- | --- | --- |
| `ANTHROPIC_API_KEY` | repository secret | Turns on Claude Haiku notes and quiz cards |
| `APIFY_TOKEN` | repository secret | Turns on X posts |
| `PULSE_AI` | the box in **Run workflow**, or your terminal | `full` = all new stories, `lite` = top 12, `off` = none. Empty = automatic. |
| `PULSE_MODEL` | your terminal | Uses another Claude model. Default: `claude-haiku-5-5`. |

## When something goes wrong

| Problem | What to do |
| --- | --- |
| The site shows 404 | Check that **Settings → Pages → Source** is **GitHub Actions**, then run the workflow again. |
| The news is late | GitHub often starts scheduled jobs hours late. Use **Run workflow** to update now. |
| Updates stopped completely | GitHub can pause schedules in quiet repos. Open **Actions → Daily Pulse** and enable it again. |
| Stories have no simple summary | Open the latest run and look for the `ai mode` line. `off` means the Mac helper ran recently, it was the evening run, or the key is missing. Run it with `full` to fill the gaps. |
| `rate limit exceeded` for GitHub on your computer | Wait an hour, or run `GITHUB_TOKEN="$(gh auth token)" python3 pipeline/fetch.py`. |
| The helper log says `Claude wrote no notes` | Check your login with `claude auth status`. If you are logged out, run `claude auth login`. |
| The helper log says `could not sync with GitHub` | Run the installer again. It resets the helper's folder. |
| The phone shows an old version | Close the app fully and open it again. |
| The 3D cards are slow | Add `?lite` to the end of the address to use flat cards. |
