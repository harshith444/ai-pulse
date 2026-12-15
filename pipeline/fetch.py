"""AI Pulse daily pipeline.

Fetches free AI news sources, ranks them, asks Claude Haiku to explain each
story in simple English, and writes public/data/latest.json plus a dated archive.

Runs with the Python standard library only. Set ANTHROPIC_API_KEY to enable
AI summaries; without it, the pipeline still works using source text and any
hand-written notes in pipeline/editorial.json.
"""

from __future__ import annotations

import datetime as dt
import hashlib
import html
import json
import math
import os
import re
import sys
import urllib.parse
import urllib.request
import xml.etree.ElementTree as ET
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
DATA = ROOT / "public" / "data"
ARCHIVE = DATA / "archive"
EDITORIAL = Path(__file__).resolve().parent / "editorial.json"
UA = "ai-pulse-reader/1.0 (personal news dashboard)"
_DATE_ARG = next((a.split("=", 1)[1] for a in sys.argv if a.startswith("--date=")), os.environ.get("PULSE_DATE"))
# --date=YYYY-MM-DD rebuilds a past day's edition (end of that day, UTC) for the archive
BACKFILL = bool(_DATE_ARG)
NOW = (dt.datetime.fromisoformat(_DATE_ARG).replace(hour=23, minute=59, tzinfo=dt.timezone.utc)
       if BACKFILL else dt.datetime.now(dt.timezone.utc))
MODEL = os.environ.get("PULSE_MODEL", "claude-haiku-5-5")

LAB_FEEDS = {
    "OpenAI": "https://openai.com/news/rss.xml",
    "Google": "https://blog.google/technology/ai/rss/",
    "Google DeepMind": "https://deepmind.google/blog/rss.xml",
    "Hugging Face": "https://huggingface.co/blog/feed.xml",
    "Microsoft Research": "https://www.microsoft.com/en-us/research/feed/",
    "NVIDIA": "https://blogs.nvidia.com/feed/",
    "Simon Willison": "https://simonwillison.net/atom/everything/",
    "The Decoder": "https://the-decoder.com/feed/",
}

YOUTUBE = {
    "Two Minute Papers": "UCbfYPyITQ-7l4upoX8nvctg",
    "AI Explained": "UCNJ1Ymd5yFuUPtn21xtRbbw",
    "Yannic Kilcher": "UCZHmQk67mSJgfCCTn7xBfew",
    "Fireship": "UCsBjURrPoezykLs9EqgamOA",
    "Matthew Berman": "UCawZsQWqfGSbCI5yjkdVkTA",
    "Anthropic": "UCrDwWp7EBBv4NwvScIpBDOA",
    "Google DeepMind": "UCP7jMXSY2xbc3KCAE0MHQ-A",
    "OpenAI": "UCXZCJLdBC09xxGZ6gcdrc6A",
}

SUBREDDITS = ["LocalLLaMA", "MachineLearning", "ClaudeAI", "OpenAI", "singularity"]

AI_WORDS = re.compile(
    r"\b(ai|llm|llms|gpt|claude|gemini|openai|anthropic|deepmind|llama|mistral|qwen|deepseek|"
    r"agent|agents|agentic|rag|mcp|model|models|transformer|diffusion|neural|inference|"
    r"fine-tun\w*|embedding\w*|vector|copilot|chatgpt|sora|gemma|hugging ?face|reasoning|"
    r"multimodal|benchmark|token\w*|prompt\w*|machine learning|deep learning)\b",
    re.I,
)

LABS = [
    ("anthropic", re.compile(r"\b(anthropic|claude)\b", re.I)),
    ("openai", re.compile(r"\b(openai|gpt[-\s]?\d|chatgpt|sora|codex|o\d-)\b", re.I)),
    ("google", re.compile(r"\b(google|gemini|deepmind|gemma|veo|notebooklm)\b", re.I)),
    ("meta", re.compile(r"\b(meta|llama)\b", re.I)),
    ("open", re.compile(r"\b(deepseek|qwen|mistral|kimi|glm|open[- ]source|open[- ]weight|hugging ?face|ollama|olmo)\b", re.I)),
]


# ---------------------------------------------------------------- helpers

def get(url: str, timeout: int = 20, headers: dict | None = None) -> bytes:
    req = urllib.request.Request(url, headers={"User-Agent": UA, **(headers or {})})
    with urllib.request.urlopen(req, timeout=timeout) as r:
        return r.read()


def get_json(url: str, **kw):
    return json.loads(get(url, **kw))


def clean(text: str | None, limit: int = 400) -> str:
    if not text:
        return ""
    text = html.unescape(re.sub(r"<[^>]+>", " ", text))
    text = re.sub(r"\s+", " ", text).strip()
    return text[:limit].rsplit(" ", 1)[0] + "…" if len(text) > limit else text


def parse_date(s: str | None) -> dt.datetime | None:
    if not s:
        return None
    s = s.strip()
    for fmt in ("%a, %d %b %Y %H:%M:%S %z", "%a, %d %b %Y %H:%M:%S %Z", "%Y-%m-%dT%H:%M:%S%z",
                "%Y-%m-%dT%H:%M:%S.%f%z", "%Y-%m-%d"):
        try:
            d = dt.datetime.strptime(s.replace("Z", "+00:00"), fmt)
            return d if d.tzinfo else d.replace(tzinfo=dt.timezone.utc)
        except ValueError:
            continue
    try:
        return dt.datetime.fromisoformat(s.replace("Z", "+00:00"))
    except ValueError:
        return None


def hours_old(d: dt.datetime | None) -> float:
    if d is None:
        return 48.0
    h = (NOW - d).total_seconds() / 3600
    return 1e9 if h < 0 else h  # items from after the edition date are excluded


def lab_of(text: str) -> str:
    for name, rx in LABS:
        if rx.search(text):
            return name
    return "other"


def item(**kw) -> dict:
    kw.setdefault("summary", "")
    kw["lab"] = kw.get("lab") or lab_of(f"{kw['title']} {kw.get('summary', '')}")
    kw["id"] = hashlib.sha1(kw["url"].encode()).hexdigest()[:10]
    return kw


# ---------------------------------------------------------------- sources

def rss(url: str, source: str, kind: str, max_age_h: float = 60) -> list[dict]:
    root = ET.fromstring(get(url))
    ns = {"a": "http://www.w3.org/2005/Atom", "media": "http://search.yahoo.com/mrss/",
          "yt": "http://www.youtube.com/xml/schemas/2015"}
    out = []
    for it in root.iter("item"):
        d = parse_date(it.findtext("pubDate"))
        if hours_old(d) > max_age_h:
            continue
        out.append(item(title=clean(it.findtext("title"), 200), url=(it.findtext("link") or "").strip(),
                        summary=clean(it.findtext("description")), source=source, kind=kind,
                        published=d.isoformat() if d else None, signal=60))
    for e in root.findall("a:entry", ns):
        d = parse_date(e.findtext("a:published", namespaces=ns) or e.findtext("a:updated", namespaces=ns))
        if hours_old(d) > max_age_h:
            continue
        link = e.find("a:link", ns)
        vid = e.findtext("yt:videoId", namespaces=ns)
        desc = e.find("media:group/media:description", ns)
        views = e.find("media:group/media:community/media:statistics", ns)
        out.append(item(title=clean(e.findtext("a:title", namespaces=ns), 200),
                        url=link.get("href") if link is not None else "",
                        summary=clean(desc.text if desc is not None else e.findtext("a:summary", namespaces=ns)),
                        source=source, kind=kind, published=d.isoformat() if d else None,
                        videoId=vid, views=int(views.get("views", 0)) if views is not None else 0,
                        signal=40))
    return out


def lab_blogs() -> list[dict]:
    out = []
    for name, url in LAB_FEEDS.items():
        try:
            items = rss(url, name, "lab", max_age_h=48)
            out += [i for i in items if name in ("OpenAI", "Google DeepMind", "Hugging Face", "The Decoder") or AI_WORDS.search(i["title"] + i["summary"])]
        except Exception as e:  # noqa: BLE001
            print(f"  ! {name}: {e}", file=sys.stderr)
    return out


def hacker_news() -> list[dict]:
    since = int((NOW - dt.timedelta(hours=36)).timestamp())
    until = int(NOW.timestamp())
    url = ("https://hn.algolia.com/api/v1/search?tags=story&hitsPerPage=100"
           f"&numericFilters=created_at_i>{since},created_at_i<{until},points>25")
    out = []
    for h in get_json(url)["hits"]:
        title = h.get("title") or ""
        if not AI_WORDS.search(title) or title.startswith("Show HN"):
            continue
        link = h.get("url") or f"https://news.ycombinator.com/item?id={h['objectID']}"
        out.append(item(title=title, url=link, source="Hacker News", kind="community",
                        published=h.get("created_at"), signal=min(100, h.get("points", 0) / 6),
                        points=h.get("points", 0), comments=h.get("num_comments", 0),
                        discussion=f"https://news.ycombinator.com/item?id={h['objectID']}"))
    return out


def reddit() -> list[dict]:
    out = []
    for sub in SUBREDDITS:
        try:
            data = get_json(f"https://www.reddit.com/r/{sub}/top.json?t=day&limit=8")
        except Exception as e:  # noqa: BLE001
            print(f"  ! reddit/{sub}: {e}", file=sys.stderr)
            continue
        for c in data["data"]["children"]:
            p = c["data"]
            if p.get("stickied") or p.get("over_18"):
                continue
            out.append(item(title=clean(p["title"], 200), url="https://www.reddit.com" + p["permalink"],
                            summary=clean(p.get("selftext"), 300), source=f"r/{sub}", kind="community",
                            published=dt.datetime.fromtimestamp(p["created_utc"], dt.timezone.utc).isoformat(),
                            signal=min(100, p.get("score", 0) / 15), points=p.get("score", 0),
                            comments=p.get("num_comments", 0)))
    return out


def github_repos() -> list[dict]:
    """Young repos gaining stars fast: stars per day since creation."""
    token = os.environ.get("GITHUB_TOKEN")
    headers = {"Accept": "application/vnd.github+json", **({"Authorization": f"Bearer {token}"} if token else {})}
    since = (NOW - dt.timedelta(days=21)).strftime("%Y-%m-%d")
    until = NOW.strftime("%Y-%m-%d")
    seen, out = set(), []
    for topic in ("llm", "ai-agents", "mcp", "rag", "generative-ai", "machine-learning"):
        q = urllib.parse.quote(f"topic:{topic} created:{since}..{until} stars:>150")
        try:
            data = get_json(f"https://api.github.com/search/repositories?q={q}&sort=stars&order=desc&per_page=12",
                            headers=headers)
        except Exception as e:  # noqa: BLE001
            print(f"  ! github/{topic}: {e}", file=sys.stderr)
            continue
        for r in data.get("items", []):
            if r["full_name"] in seen or re.search(r"\d{4}$", r["owner"]["login"]) or "free-api" in r["name"]:
                continue
            seen.add(r["full_name"])
            created = parse_date(r["created_at"])
            days = max(1.0, hours_old(created) / 24)
            out.append(item(title=r["full_name"], url=r["html_url"], summary=clean(r.get("description"), 240),
                            source="GitHub", kind="repo", published=r["created_at"],
                            stars=r["stargazers_count"], starsPerDay=round(r["stargazers_count"] / days),
                            language=r.get("language"), topics=r.get("topics", [])[:5],
                            signal=min(100, r["stargazers_count"] / days / 8)))
    out.sort(key=lambda r: r["starsPerDay"], reverse=True)
    return out[:14]


def hf_models() -> list[dict]:
    out = []
    for m in get_json("https://huggingface.co/api/models?sort=trendingScore&direction=-1&limit=25"):
        if re.search(r"uncensored|abliterated|nsfw", m["id"], re.I):
            continue
        out.append(item(title=m["id"], url=f"https://huggingface.co/{m['id']}", source="Hugging Face",
                        kind="model", published=m.get("createdAt"), likes=m.get("likes", 0),
                        downloads=m.get("downloads", 0), task=m.get("pipeline_tag"),
                        signal=min(100, (m.get("trendingScore") or 0) / 3), lab="open"))
    return out[:15]


def hf_papers() -> list[dict]:
    out = []
    day = f"&date={NOW.strftime('%Y-%m-%d')}" if BACKFILL else ""
    for p in get_json(f"https://huggingface.co/api/daily_papers?limit=30{day}"):
        paper = p.get("paper", {})
        out.append(item(title=clean(paper.get("title") or p.get("title"), 220),
                        url=f"https://huggingface.co/papers/{paper.get('id')}",
                        summary=clean(paper.get("summary"), 420), source="HF Daily Papers", kind="paper",
                        published=p.get("publishedAt"), upvotes=paper.get("upvotes", 0),
                        thumbnail=p.get("thumbnail"), signal=min(100, paper.get("upvotes", 0) * 1.5)))
    out.sort(key=lambda p: p["upvotes"], reverse=True)
    return out[:12]


def youtube() -> list[dict]:
    out = []
    for name, cid in YOUTUBE.items():
        try:
            vids = rss(f"https://www.youtube.com/feeds/videos.xml?channel_id={cid}", name, "video", max_age_h=24 * 5)
        except Exception as e:  # noqa: BLE001
            print(f"  ! youtube/{name}: {e}", file=sys.stderr)
            continue
        for v in vids[:3]:
            if v.get("videoId") and "/shorts/" not in v["url"] and "#shorts" not in v["title"].lower():
                v["thumbnail"] = f"https://i.ytimg.com/vi/{v['videoId']}/hqdefault.jpg"
                v["signal"] = min(100, 30 + math.log10(max(10, v.get("views", 0))) * 12)
                out.append(v)
    out.sort(key=lambda v: v.get("views", 0), reverse=True)
    return out[:10]


# ---------------------------------------------------------------- builders: what people made with AI

UNSAFE = re.compile(r"uncensored|abliterated|nsfw|nude|naked|porn|hentai|lewd|eros|erotic|18\+|onlyfans|undress|waifu|face.?swap|deepfake", re.I)
BUILD_WORDS = re.compile(r"\b(built|build|building|made|make|launch|launched|released|open.?source|i created|side project|my )\b", re.I)


def show_hn() -> list[dict]:
    since = int((NOW - dt.timedelta(hours=72)).timestamp())
    q = urllib.parse.urlencode({"tags": "show_hn", "hitsPerPage": 100,
                                "numericFilters": f"created_at_i>{since},created_at_i<{int(NOW.timestamp())},points>3"})
    out = []
    for h in get_json(f"https://hn.algolia.com/api/v1/search?{q}")["hits"]:
        title = h.get("title") or ""
        if not AI_WORDS.search(title) or UNSAFE.search(title):
            continue
        name, _, tagline = title.removeprefix("Show HN:").strip().partition(" – ")
        if not tagline:
            name, _, tagline = title.removeprefix("Show HN:").strip().partition(" - ")
        out.append(item(title=name.strip() or title, url=h.get("url") or f"https://news.ycombinator.com/item?id={h['objectID']}",
                        summary=tagline.strip(), source="Show HN", kind="build", published=h.get("created_at"),
                        points=h.get("points", 0), comments=h.get("num_comments", 0),
                        discussion=f"https://news.ycombinator.com/item?id={h['objectID']}",
                        signal=min(100, 20 + h.get("points", 0) * 1.5)))
    return out


def product_hunt() -> list[dict]:
    ns = {"a": "http://www.w3.org/2005/Atom"}
    root = ET.fromstring(get("https://www.producthunt.com/feed?category=artificial-intelligence"))
    out = []
    for e in root.findall("a:entry", ns)[:25]:
        d = parse_date(e.findtext("a:published", namespaces=ns))
        if hours_old(d) > 72:
            continue
        title = clean(e.findtext("a:title", namespaces=ns), 120)
        link = e.find("a:link", ns)
        desc = re.sub(r"\s*Discussion\s*\|\s*Link\s*$", "", clean(e.findtext("a:content", namespaces=ns), 300))
        if UNSAFE.search(title + desc):
            continue
        out.append(item(title=title, url=link.get("href") if link is not None else "", summary=desc,
                        source="Product Hunt", kind="build", published=d.isoformat() if d else None, signal=45))
    return out


def hf_spaces() -> list[dict]:
    out = []
    for sp in get_json("https://huggingface.co/api/spaces?sort=trendingScore&direction=-1&limit=40"):
        sid = sp["id"]
        desc = ((sp.get("cardData") or {}).get("short_description") or "")
        if UNSAFE.search(sid + " " + desc):
            continue
        out.append(item(title=sid, url=f"https://huggingface.co/spaces/{sid}", summary=desc, source="HF Spaces",
                        kind="build", published=sp.get("createdAt"), likes=sp.get("likes", 0),
                        signal=min(100, 25 + sp.get("likes", 0) / 12)))
    return out[:12]


def dev_to() -> list[dict]:
    out = []
    for a in get_json("https://dev.to/api/articles?tag=ai&top=2&per_page=40"):
        if not BUILD_WORDS.search(a["title"]) or UNSAFE.search(a["title"]) or hours_old(parse_date(a.get("published_at"))) > 96:
            continue
        out.append(item(title=clean(a["title"], 160), url=a["url"], summary=clean(a.get("description"), 240),
                        source="dev.to", kind="build", published=a.get("published_at"),
                        likes=a.get("public_reactions_count", 0), author=a.get("user", {}).get("name"),
                        signal=min(100, 20 + a.get("public_reactions_count", 0))))
    return out


def builders() -> list[dict]:
    """A mix of things people built with AI, at most 6 from each source."""
    pools = []
    # trending lists have no history, so a backfilled day only uses sources with dates
    for fn in ((show_hn, product_hunt, dev_to) if BACKFILL else (show_hn, product_hunt, hf_spaces, dev_to)):
        try:
            got = sorted(fn(), key=lambda i: i["signal"], reverse=True)[:6]
            pools.append(got)
            print(f"  build/{fn.__name__:12} {len(got)}")
        except Exception as e:  # noqa: BLE001
            print(f"  ! build/{fn.__name__}: {e}", file=sys.stderr)
    mixed = []
    for row in zip(*[p + [None] * 6 for p in pools]):  # interleave sources
        mixed += [i for i in row if i]
    return mixed[:22]


# ---------------------------------------------------------------- voices: what AI people are posting

BLUESKY_PEOPLE = [
    "simonwillison.net", "emollick.bsky.social", "natolambert.bsky.social", "alphaxiv.org", "timkellogg.me",
    "tedunderwood.com", "colin-fraser.net", "cameron.stream", "anil.recoil.org", "danielvanstrien.bsky.social",
    "kylecranmer.bsky.social", "mmitchell.bsky.social", "hamel.bsky.social", "chiphuyen.bsky.social", "swyx.io",
]
ALWAYS_AI = {"alphaxiv.org", "simonwillison.net", "natolambert.bsky.social", "emollick.bsky.social", "timkellogg.me"}


def _bsky_author(handle: str) -> list[dict]:
    url = ("https://public.api.bsky.app/xrpc/app.bsky.feed.getAuthorFeed?"
           + urllib.parse.urlencode({"actor": handle, "limit": 25, "filter": "posts_no_replies"}))
    out = []
    for row in get_json(url).get("feed", []):
        if row.get("reason"):  # reposts of other people
            continue
        post = row["post"]
        rec = post.get("record", {})
        text = rec.get("text", "")
        d = parse_date(rec.get("createdAt") or post.get("indexedAt"))
        if hours_old(d) > 48 or len(text) < 50 or UNSAFE.search(text):
            continue
        if handle not in ALWAYS_AI and not AI_WORDS.search(text):
            continue
        author = post["author"]
        embed = post.get("embed") or {}
        ext = embed.get("external") or (embed.get("media") or {}).get("external") or {}
        images = embed.get("images") or (embed.get("media") or {}).get("images") or []
        out.append(item(
            title=text[:90], url=f"https://bsky.app/profile/{author['handle']}/post/{post['uri'].rsplit('/', 1)[-1]}",
            summary=text, source="Bluesky", kind="post", published=d.isoformat() if d else None,
            author=author.get("displayName") or author["handle"], handle=author["handle"], avatar=author.get("avatar"),
            likes=post.get("likeCount", 0), reposts=post.get("repostCount", 0),
            link={"url": ext.get("uri"), "title": ext.get("title"), "thumb": ext.get("thumb")} if ext.get("uri") else None,
            image=(images[0].get("thumb") if images else None),
            signal=min(100, 10 + post.get("likeCount", 0) / 4), lab="other"))
    return sorted(out, key=lambda i: i["likes"], reverse=True)[:3]  # at most 3 per person


def bluesky() -> list[dict]:
    with ThreadPoolExecutor(max_workers=6) as pool:
        groups = list(pool.map(lambda h: _safe(_bsky_author, h), BLUESKY_PEOPLE))
    posts = [p for g in groups for p in g]
    return sorted(posts, key=lambda i: i["likes"], reverse=True)[:16]


def _safe(fn, *args):
    try:
        return fn(*args)
    except Exception as e:  # noqa: BLE001
        print(f"  ! {fn.__name__}{args}: {e}", file=sys.stderr)
        return []


# X (Twitter) through Apify. OFF unless APIFY_TOKEN is set. Hard money limits:
#   - one paid run per day (later runs reuse the saved posts)
#   - Apify stops the run at X_RUN_CAP_USD
#   - the robot stops for the month once X_MONTH_CAP_USD is spent (tracked in pipeline/apify_budget.json)
X_ACTOR = "kaitoeasyapi~twitter-x-data-tweet-scraper-pay-per-result-cheapest"
X_RUN_CAP_USD = 0.03
X_MONTH_CAP_USD = 1.50
X_PRICE_PER_ITEM = 0.00014
BUDGET = Path(__file__).resolve().parent / "apify_budget.json"
X_PEOPLE = ["AnthropicAI", "OpenAI", "GoogleDeepMind", "huggingface", "karpathy", "simonw", "swyx", "AndrewYNg"]


def x_posts() -> list[dict]:
    token = os.environ.get("APIFY_TOKEN")
    if not token or BACKFILL:
        return []
    today = ARCHIVE / f"{NOW.strftime('%Y-%m-%d')}.json"
    if today.exists():  # only one paid run per day
        saved = [v for v in json.loads(today.read_text()).get("voices", []) if v.get("source") == "X"]
        if saved:
            print("  x        reused today's saved posts (no charge)")
            return saved
    month = NOW.strftime("%Y-%m")
    budget = json.loads(BUDGET.read_text()) if BUDGET.exists() else {}
    if budget.get("month") != month:
        budget = {"month": month, "spentUsd": 0.0, "runs": 0, "items": 0}
    if budget["spentUsd"] >= X_MONTH_CAP_USD:
        print(f"  x        skipped: monthly cap ${X_MONTH_CAP_USD} reached")
        return []
    since = (NOW - dt.timedelta(hours=48)).strftime("%Y-%m-%d")
    terms = [
        f'(built OR shipped OR launched OR "I made") (Claude OR GPT OR Gemini OR "AI agent" OR LLM OR MCP) '
        f"min_faves:150 lang:en -filter:replies -filter:nativeretweets filter:safe since:{since}",
        "(" + " OR ".join(f"from:{p}" for p in X_PEOPLE) + f") -filter:replies since:{since}",
    ]
    body = json.dumps({"searchTerms": terms, "maxItems": 20, "queryType": "Top"}).encode()
    req = urllib.request.Request(
        f"https://api.apify.com/v2/acts/{X_ACTOR}/run-sync-get-dataset-items?timeout=120&maxTotalChargeUsd={X_RUN_CAP_USD}",
        data=body, headers={"Authorization": f"Bearer {token}", "Content-Type": "application/json", "User-Agent": UA})
    with urllib.request.urlopen(req, timeout=180) as r:
        rows = json.loads(r.read())
    cost = min(X_RUN_CAP_USD, len(rows) * X_PRICE_PER_ITEM)
    budget.update(spentUsd=round(budget["spentUsd"] + cost, 4), runs=budget["runs"] + 1, items=budget["items"] + len(rows))
    BUDGET.write_text(json.dumps(budget, indent=1))
    print(f"  x        {len(rows)} posts, ~${cost:.4f} (month ${budget['spentUsd']:.3f} of ${X_MONTH_CAP_USD})")
    out = []
    for t in rows:
        d = parse_date(t.get("createdAt"))
        if d is None:
            try:
                d = dt.datetime.strptime(t["createdAt"], "%a %b %d %H:%M:%S %z %Y")
            except Exception:  # noqa: BLE001
                d = None
        text = t.get("text", "")
        if hours_old(d) > 48 or len(text) < 50 or t.get("possiblySensitive") or UNSAFE.search(text):
            continue
        a = t.get("author") or {}
        out.append(item(title=text[:90], url=t.get("url") or t.get("twitterUrl", ""), summary=text, source="X",
                        kind="post", published=d.isoformat() if d else None, author=a.get("name"),
                        handle=a.get("userName"), avatar=a.get("profilePicture"), likes=t.get("likeCount", 0),
                        reposts=t.get("retweetCount", 0), views=t.get("viewCount", 0),
                        signal=min(100, 10 + t.get("likeCount", 0) / 40), lab="other"))
    return sorted(out, key=lambda i: i["likes"], reverse=True)[:16]


def voices() -> list[dict]:
    posts = bluesky() + _safe(x_posts)
    return sorted(posts, key=lambda i: i["signal"], reverse=True)[:24]


def lobsters() -> list[dict]:
    return [dict(i, kind="community", signal=35) for i in rss("https://lobste.rs/t/ai.rss", "Lobsters", "community", 36)]


# ---------------------------------------------------------------- ranking

def dedupe(items: list[dict]) -> list[dict]:
    def key(t: str) -> frozenset:
        return frozenset(w for w in re.findall(r"[a-z0-9]+", t.lower()) if len(w) > 3)

    kept: list[dict] = []
    for it in sorted(items, key=lambda i: i["signal"], reverse=True):
        k, dup = key(it["title"]), None
        for other in kept:
            ok = key(other["title"])
            if it["url"] == other["url"] or (k and ok and len(k & ok) / len(k | ok) > 0.5):
                dup = other
                break
        if dup:
            dup.setdefault("alsoOn", []).append({"source": it["source"], "url": it["url"]})
            dup["signal"] = min(100, dup["signal"] + 8)
        else:
            kept.append(it)
    return kept


def rank(it: dict) -> float:
    lab_boost = {"lab": 28, "paper": 0, "repo": 4, "model": 4, "community": 0, "video": -5, "build": 0, "post": 0}[it["kind"]]
    big = 12 if it["lab"] in ("openai", "anthropic", "google") else 0
    age = hours_old(parse_date(it.get("published")))
    fresh = max(0, 40 - age * 0.8) - (30 if age > 48 and it["kind"] in ("lab", "community") else 0)
    return round(it["signal"] + lab_boost + big + fresh, 1)


def article_text(url: str, limit: int = 3500) -> str:
    """Main paragraphs of an article page, so summaries are based on the real story."""
    try:
        raw = get(url, timeout=15).decode("utf-8", "ignore")
    except Exception:  # noqa: BLE001
        return ""
    raw = re.sub(r"(?is)<(script|style|nav|header|footer|aside)[^>]*>.*?</\1>", " ", raw)
    paras = [clean(p, 2000) for p in re.findall(r"(?is)<p[^>]*>(.*?)</p>", raw)]
    junk = re.compile(r'cookie|subscribe|sign up|newsletter|">|\]:|Back to Articles|Show Gist|You must be signed in'
                      r'|Ask a question about the article|^Ad$', re.I)
    paras = [p for p in paras if len(p) > 60 and not junk.search(p)]
    text = " ".join(paras)
    text = re.sub(r"^(Easy Perspectives Terms Own question\s*)?(Key Points\s*)?", "", text)
    return text[:limit]


# ---------------------------------------------------------------- Claude

PROMPT = """You are the editor of "AI Pulse", a daily AI news page for one reader: an AI/ML engineer
whose English is basic and who gets bored by jargon. Write in very simple, short English (like for a
smart 14 year old). No hype words. Each story below has an id.

For EVERY story return an object with:
- id (same id)
- headline: max 9 words, plain words, says what happened
- summary: 1-2 short sentences, max 30 words total (shown on the card)
- brief: 3-5 short sentences, 50-90 words. Explain what happened, who did it, the key numbers or facts,
  and what changes now. Use ONLY facts from the story text. This lets the reader skip the full article.
- bullets: 2-3 key facts as short strings, max 12 words each
- idea: ONLY for items whose source is Show HN, Product Hunt, HF Spaces or dev.to: one sentence,
  "You could..." — how the reader could use this idea in their own work or projects. Otherwise null.
- why: one sentence, why an AI engineer should care (or "Skip unless curious" if low value)
- term: the single hardest word in the story, or null. If present: {"word": "...", "meaning": "max 12 simple words"}
- tag: one of "Model release", "Tool", "Research", "Agents", "Open source", "Business", "Safety", "Video"
- importance: 1-10 = how NEW and USEFUL this is for a working AI engineer.
  High (7-10): new models or tools they can use today, surprising research results, practical techniques,
  clever things people built, real numbers (benchmarks, costs, speed). Low (1-4): generic business, funding,
  policy, opinion, hype, or anything they have likely already seen. Be strict: most stories are 4-6.

Also return:
- lede: one sentence (max 22 words) that sums up today in AI, plain and a little fun
- wordOfDay: {"word", "meaning" (simple, max 15 words), "example" (one sentence using the wardrobe-app idea: an app that picks outfits from your photos)}
- trends: 3-6 short topic names that are hot today

Rules you must follow:
- Use only facts that are in the story's own title and text. Never invent numbers, names, dates or quotes.
  If the text is empty or too short, keep brief to 1-2 sentences and set bullets to [].
- Never write about the source text itself ("the text says", "no pricing is given", "results are not
  included", "check the page"). Say only what is known; a short brief is better than filler.
- If the source is a social post (Hacker News link to x.com, Bluesky, X) or the claim is not confirmed,
  say so plainly, for example "A viral post claims...".
- The reader has a wardrobe-app learning project, but only mention it in wordOfDay.example or when a story
  really connects to it (images, outfits, recommendations, vision models).
- Keep every id exactly as given. Return one object per story, in any order.
- Plain English: short sentences, everyday words, explain any technical word in brackets the first time.

Return ONLY valid JSON, no markdown fences: {"lede": "...", "wordOfDay": {...}, "trends": [...], "stories": [...]}

Stories:
"""


def _claude_batch(client, items: list[dict]) -> dict:
    payload = [{"id": i["id"], "title": i["title"], "source": i["source"], "published": i.get("published"),
                "text": (i.get("text") or i.get("summary", ""))[:2500]} for i in items]
    with client.messages.stream(
        model=MODEL,
        max_tokens=32000,
        output_config={"effort": "low"},  # summaries don't need deep reasoning; keeps cost and time down
        messages=[{"role": "user", "content": PROMPT + json.dumps(payload, ensure_ascii=False)}],
    ) as stream:
        msg = stream.get_final_message()
    if msg.stop_reason not in ("end_turn", "stop_sequence"):
        raise RuntimeError(f"Claude stopped early: {msg.stop_reason}")
    text = "".join(b.text for b in msg.content if b.type == "text")
    u = msg.usage
    _claude_batch.cost += u.input_tokens * 0.10 / 1e6 + u.output_tokens * 0.50 / 1e6
    return json.loads(text[text.index("{"): text.rindex("}") + 1])


_claude_batch.cost = 0.0


def enrich_with_claude(items: list[dict], size: int = 20) -> dict | None:
    """Explain every item in simple English with Claude Haiku, in small groups so no answer is cut off."""
    if not os.environ.get("ANTHROPIC_API_KEY"):
        return None
    try:
        import anthropic  # installed by the GitHub workflow; optional on a laptop
    except ImportError:
        print("  ! claude: pip install anthropic to enable summaries", file=sys.stderr)
        return None
    client = anthropic.Anthropic()
    merged: dict = {"stories": []}
    groups = [items[i:i + size] for i in range(0, len(items), size)]
    with ThreadPoolExecutor(max_workers=3) as pool:
        results = list(pool.map(lambda g: _safe(_claude_batch, client, g), groups))
    for res in results:  # the first group holds the top news, so its lede/word/trends win
        if not res:
            continue
        merged["stories"] += res.get("stories", [])
        for k in ("lede", "wordOfDay", "trends"):
            if res.get(k) and k not in merged:
                merged[k] = res[k]
    ok = sum(1 for r in results if r)
    print(f"  claude   {ok}/{len(groups)} groups, about ${_claude_batch.cost:.3f}")
    return merged if merged["stories"] else None


def apply_enrichment(items: list[dict], data: dict) -> None:
    by_id = {s["id"]: s for s in data.get("stories", [])}
    for it in items:
        s = by_id.get(it["id"])
        if not s:
            continue
        it["raw"] = it.get("summary", "")
        for k in ("headline", "summary", "brief", "bullets", "idea", "why", "term", "tag", "importance"):
            if s.get(k) is not None:
                it[k] = s[k]


BITES_HISTORY = Path(__file__).resolve().parent / "bites_history.json"

BITES_PROMPT = """You write "Daily bites" for an experienced AI/ML engineer who wants to stay sharp.
Write 10 quiz cards that test real AI knowledge. They are NOT about today's news.
Mix topics across: ML basics, deep learning, transformers and attention, LLM training and inference
(tokens, KV cache, quantization, LoRA, RLHF, distillation, mixture of experts), embeddings and vector
databases, RAG, agents and tool use, MCP, evals, GPUs and hardware, AI history, and math intuition.
Difficulty: medium to hard, the kind of question an interviewer asks. Not childish, not trivia.

Card types (use at least 3 different types):
  "guess": a question + "options" (3 or 4 short answers) + "answer" (index of the right one)
  "myth":  a common wrong belief as the hook + "isMyth" (true or false)
  "fact":  a surprising, well-established fact + "big" (short number or word, max 6 characters)
  "how":   how something works + "steps" (exactly 3 steps, max 10 words each)
Each card: {"type", "hook" (max 14 words), "body" (max 60 words, simple English: first state the answer clearly,
then explain WHY it is right in one or two short sentences), "ref", plus its fields}.
"ref": {"label": "..."}: the name of ONE well-known source where the reader can learn more, such as the original
paper title, a textbook topic, or official docs name (e.g. "Attention Is All You Need", "LoRA paper", "Okapi BM25").
Give only the name, never a URL.
Only well-established, widely accepted facts. If you are not sure of an exact number, do not use one.
Do not repeat or closely rephrase any of these earlier hooks:
"""


def make_bites() -> list[dict]:
    """5 general AI-knowledge cards from Claude Haiku, never repeating earlier ones."""
    if not os.environ.get("ANTHROPIC_API_KEY"):
        return []
    try:
        import anthropic
    except ImportError:
        return []
    history = json.loads(BITES_HISTORY.read_text()) if BITES_HISTORY.exists() else []
    client = anthropic.Anthropic()
    msg = client.messages.create(
        model=MODEL, max_tokens=16000, output_config={"effort": "low"},
        messages=[{"role": "user", "content": BITES_PROMPT + json.dumps(history[-150:], ensure_ascii=False)
                   + '\n\nReturn ONLY JSON: {"bites": [...]}'}],
    )
    text = "".join(b.text for b in msg.content if b.type == "text")
    bites = clean_bites(json.loads(text[text.index("{"): text.rindex("}") + 1]).get("bites", []))
    BITES_HISTORY.write_text(json.dumps((history + [b["hook"] for b in bites])[-300:], ensure_ascii=False, indent=0))
    u = msg.usage
    print(f"  bites    {len(bites)} new, about ${u.input_tokens * 0.10 / 1e6 + u.output_tokens * 0.50 / 1e6:.3f}")
    return bites


def clean_bites(raw: list, date: str = "") -> list[dict]:
    """Keep only well-formed bites, so a bad one never breaks the page."""
    out = []
    for i, b in enumerate(raw[:10]):
        if not isinstance(b, dict) or not b.get("hook") or not b.get("body"):
            continue
        t = b.get("type")
        if t == "guess" and not (isinstance(b.get("options"), list) and len(b["options"]) >= 2
                                 and isinstance(b.get("answer"), int) and 0 <= b["answer"] < len(b["options"])):
            continue
        if t == "how" and not (isinstance(b.get("steps"), list) and b["steps"]):
            continue
        if t == "myth" and not isinstance(b.get("isMyth"), bool):
            continue
        if t not in ("guess", "fact", "how", "myth"):
            continue
        b.pop("storyId", None)
        ref = b.get("ref")  # keep only a source name; the page turns it into a search link (no invented URLs)
        b["ref"] = {"label": str(ref.get("label"))[:90]} if isinstance(ref, dict) and ref.get("label") else None
        if t == "guess":  # shuffle so the right answer isn't always first
            import random
            opts = list(b["options"])
            right = opts[b["answer"]]
            random.shuffle(opts)
            b["options"], b["answer"] = opts, opts.index(right)
        out.append({**b, "id": "b-" + hashlib.sha1(b["hook"].encode()).hexdigest()[:10]})
    return out


def first_sentences(text: str, max_words: int) -> str:
    out: list[str] = []
    for sent in re.split(r"(?<=[.!?])\s+", text.strip()):
        if out and len(" ".join(out + [sent]).split()) > max_words:
            break
        out.append(sent)
    return " ".join(out)


TAG_RULES = [
    ("Safety", r"safety|security|attack|cyber|encrypt|crypto|nsa|fbi|risk|regulat|law|ban|threat|privacy|deepfake"),
    ("Business", r"layoff|job|invest|fund|billion|market|bubble|revenue|ceo|compan|economy|price|deal|power|data center"),
    ("Model release", r"releas|launch|introduc|new model|open.weight|gpt-|claude \d|gemini \d|qwen|llama|ergo|model"),
    ("Agents", r"agent|mcp|a2a|autonom|harness|workflow"),
    ("Research", r"paper|research|study|benchmark|math|algorithm|neurips|arxiv"),
    ("Open source", r"open.source|github|repo"),
]


COMMON_NAMES = {"AI", "The", "A", "An", "New", "Google", "OpenAI", "Anthropic", "Claude", "Meta", "Microsoft",
                "Nvidia", "NVIDIA", "Apple", "Amazon", "GPT", "LLM", "How", "Why", "What", "Show", "HN", "US"}


def dedupe_by_topic(stories: list[dict]) -> list[dict]:
    """Second pass after summaries: merge stories about the same named thing (e.g. 3 posts about 'Nano Banana 3')."""
    def names(it: dict) -> set[str]:
        text = f"{it.get('headline', '')} {it['title']}"
        return {w for w in re.findall(r"[A-Z][A-Za-z0-9.-]+|\d+(?:\.\d+)?", text) if w not in COMMON_NAMES}
    def words(it: dict) -> set[str]:
        stop = {"with", "from", "that", "this", "their", "about", "into", "over", "more", "than", "using", "uses", "new"}
        return {w for w in re.findall(r"[a-z0-9]+", it.get("headline", it["title"]).lower()) if len(w) > 3 and w not in stop}

    def same(a: dict, b: dict) -> bool:
        if len(names(a) & names(b)) >= 2:
            return True
        wa, wb = words(a), words(b)
        return bool(wa and wb) and len(wa & wb) / len(wa | wb) >= 0.4

    kept: list[dict] = []
    for it in stories:  # already sorted best-first
        twin = next((k for k in kept if same(it, k)), None)
        if twin:
            twin.setdefault("alsoOn", []).append({"source": it["source"], "url": it["url"]})
        else:
            kept.append(it)
    return kept


LAPTOP_STAMP = Path(__file__).resolve().parent / "laptop_active.txt"


def ai_mode() -> str:
    """off: no paid API (laptop is active, or evening run). lite: Mac idle 36h+, morning run, top 12 only. full: forced."""
    if not os.environ.get("ANTHROPIC_API_KEY"):
        return "off"
    if os.environ.get("PULSE_AI") in ("full", "lite", "off"):
        return os.environ["PULSE_AI"]
    try:
        last = dt.datetime.fromisoformat(LAPTOP_STAMP.read_text().strip())
        if (NOW - last).total_seconds() < 36 * 3600:
            return "off"  # the laptop wrote summaries recently and will do it again
    except (OSError, ValueError):
        pass
    # only the morning cloud run (planned 00:30 UTC) spends money. GitHub can start it hours late, so allow until noon.
    return "lite" if NOW.hour < 12 else "off"


def summary_cache(days: int = 3) -> dict[str, dict]:
    """id -> summary fields from recent editions, so a story is only ever explained once."""
    keys = ("headline", "summary", "brief", "bullets", "idea", "why", "term", "tag", "importance")
    cache: dict[str, dict] = {}
    files = sorted(ARCHIVE.glob("*.json"), reverse=True)[:days]
    for f in reversed(files):  # newest wins
        try:
            issue = json.loads(f.read_text())
        except Exception:  # noqa: BLE001
            continue
        for k in ("stories", "repos", "papers", "models", "videos", "builds"):
            for it in issue.get(k, []):
                if it.get("why") and it.get("brief"):
                    cache[it["id"]] = {"id": it["id"], **{x: it[x] for x in keys if x in it}}
    return cache


def fallback_tag(it: dict) -> str:
    fixed = {"repo": "Open source", "model": "Model release", "paper": "Research", "video": "Video"}.get(it["kind"])
    if fixed:
        return fixed
    text = f"{it['title']} {it.get('summary', '')}"
    return next((tag for tag, rx in TAG_RULES if re.search(rx, text, re.I)), "Tool")


# ---------------------------------------------------------------- main

def main() -> None:
    jobs = {"labs": lab_blogs, "hn": hacker_news, "lobsters": lobsters, "repos": github_repos, "builds": builders,
            "voices": (lambda: []) if BACKFILL else voices,
            "models": (lambda: []) if BACKFILL else hf_models, "papers": hf_papers, "videos": youtube}
    results: dict[str, list] = {}
    with ThreadPoolExecutor(max_workers=9) as pool:
        futures = {name: pool.submit(fn) for name, fn in jobs.items()}
        for name, f in futures.items():
            try:
                results[name] = f.result()
            except Exception as e:  # noqa: BLE001
                print(f"  ! {name} failed: {e}", file=sys.stderr)
                results[name] = []
            print(f"  {name:8} {len(results[name])}")

    # if a source failed this run (rate limit, outage), keep what we saved earlier for the same day
    prev_path = ARCHIVE / f"{NOW.strftime('%Y-%m-%d')}.json"
    if prev_path.exists():
        prev = json.loads(prev_path.read_text())
        for key in ("repos", "models", "papers", "videos", "builds", "voices"):
            if not results.get(key) and prev.get(key):
                results[key] = prev[key]
                print(f"  kept     {key} from earlier run")

    news = dedupe(results["labs"] + results["hn"] + results["lobsters"])
    for it in news + results["repos"] + results["models"] + results["papers"] + results["videos"] + results["builds"]:
        it["rank"] = rank(it)
    news.sort(key=lambda i: i["rank"], reverse=True)
    news = news[:40]

    with ThreadPoolExecutor(max_workers=8) as pool:  # read the real articles for the top stories
        texts = list(pool.map(lambda it: article_text(it["url"]), news[:20]))
    for it, t in zip(news, texts):
        if t:
            it["text"] = t
    if os.environ.get("PULSE_DUMP"):
        Path(os.environ["PULSE_DUMP"]).write_text(json.dumps(
            [{k: i.get(k) for k in ("id", "title", "source", "published", "summary", "text", "url")} for i in news],
            ensure_ascii=False, indent=1))

    to_explain = news + results["repos"][:8] + results["papers"][:6] + results["models"][:6] + results["videos"][:6] + results["builds"]
    # Who writes summaries? The laptop (your Claude subscription) first. Paid Haiku only as a small backup.
    mode = ai_mode()
    print(f"  ai mode  {mode}")
    # reuse summaries already written in the last few days: only new stories cost money
    cache = summary_cache()
    reused = [it for it in to_explain if it["id"] in cache]
    apply_enrichment(reused, {"stories": [cache[it["id"]] for it in reused]})
    fresh = [it for it in to_explain if it["id"] not in cache]
    print(f"  cache    {len(reused)} reused, {len(fresh)} new to explain")
    if mode == "lite":  # Mac idle for a while: explain only the top new news, keep it cheap
        fresh = sorted([it for it in fresh if it in news], key=lambda i: i["rank"], reverse=True)[:12]
    extras: dict = {}
    try:
        extras = (enrich_with_claude(fresh) if fresh and mode != "off" else None) or {}
        if extras:
            apply_enrichment(fresh, extras)
            print("  claude   enriched", len(extras.get("stories", [])))
    except Exception as e:  # noqa: BLE001
        print(f"  ! claude: {e}", file=sys.stderr)
    prev = json.loads((DATA / "latest.json").read_text()) if (DATA / "latest.json").exists() else {}
    if prev.get("date") == NOW.strftime("%Y-%m-%d"):  # nothing new this run: keep this morning's lede and word
        for k in ("lede", "wordOfDay", "trends"):
            extras.setdefault(k, prev.get(k))
    try:
        extras["bites"] = (make_bites() if mode != "off" else []) or extras.get("bites") or prev.get("bites") or []
    except Exception as e:  # noqa: BLE001
        print(f"  ! bites: {e}", file=sys.stderr)

    manual = json.loads(EDITORIAL.read_text()) if EDITORIAL.exists() else {}
    if manual.get("date") == NOW.strftime("%Y-%m-%d"):  # hand-written notes for that day win
        apply_enrichment(to_explain, manual)
        for k in ("lede", "wordOfDay", "trends", "bites"):
            extras.setdefault(k, manual.get(k))

    for it in to_explain:  # no AI summary? use the article's own first sentences
        source_text = it.get("text") or (it.get("summary") if len(it.get("summary") or "") > 120 else "")
        if not it.get("brief") and source_text:
            it["brief"] = first_sentences(source_text, 85)
        if not it.get("summary") and it.get("brief"):
            it["summary"] = first_sentences(it["brief"], 32)
        it.setdefault("headline", it["title"])
        it.setdefault("tag", fallback_tag(it))
        it.setdefault("importance", max(1, min(5, round(it["rank"] / 20))))

    news.sort(key=lambda i: (i.get("importance", 0), i["rank"]), reverse=True)
    before = len(news)
    news = dedupe_by_topic(news)
    if before != len(news):
        print(f"  dedupe   merged {before - len(news)} same-topic stories")
    for it in news:
        it.pop("text", None)
    date = NOW.strftime("%Y-%m-%d")
    issue = {
        "date": date,
        "generatedAt": NOW.isoformat(timespec="seconds"),
        "lede": extras.get("lede") or (f"Top story: {news[0].get('headline') or news[0]['title']}." if news else "Here is what moved in AI today."),
        "wordOfDay": extras.get("wordOfDay"),
        "trends": extras.get("trends") or [],
        "bites": extras.get("bites") or [],
        "stories": news,
        "repos": results["repos"],
        "models": results["models"],
        "papers": results["papers"],
        "videos": results["videos"],
        "builds": results["builds"],
        "voices": results["voices"],
        "counts": {k: len(v) for k, v in results.items()},
    }
    ARCHIVE.mkdir(parents=True, exist_ok=True)
    text = json.dumps(issue, ensure_ascii=False, indent=1)
    if not BACKFILL:
        (DATA / "latest.json").write_text(text)
    (ARCHIVE / f"{date}.json").write_text(text)
    days = sorted((p.stem for p in ARCHIVE.glob("*.json")), reverse=True)
    (DATA / "index.json").write_text(json.dumps({"days": days}))
    print(f"wrote {date}: {len(news)} stories")


def reapply() -> None:
    """Apply pipeline/editorial.json to the current latest.json without fetching again."""
    issue = json.loads((DATA / "latest.json").read_text())
    manual = json.loads(EDITORIAL.read_text())
    apply_enrichment(issue["stories"] + issue["repos"] + issue["models"] + issue["papers"] + issue["videos"]
                     + issue.get("builds", []), manual)
    for k in ("lede", "wordOfDay", "trends"):
        if manual.get(k):
            issue[k] = manual[k]
    if manual.get("bites"):
        issue["bites"] = clean_bites(manual["bites"], issue["date"])
        history = json.loads(BITES_HISTORY.read_text()) if BITES_HISTORY.exists() else []
        BITES_HISTORY.write_text(json.dumps((history + [b["hook"] for b in issue["bites"]])[-300:], ensure_ascii=False, indent=0))
    issue["stories"].sort(key=lambda i: (i.get("importance", 0), i["rank"]), reverse=True)
    text = json.dumps(issue, ensure_ascii=False, indent=1)
    (DATA / "latest.json").write_text(text)
    (ARCHIVE / f"{issue['date']}.json").write_text(text)
    print("re-applied notes to", issue["date"])


def laptop_todo(folder: str) -> None:
    """Write the items that still need simple-English notes, plus the instructions, for Claude Code on the laptop."""
    issue = json.loads((DATA / "latest.json").read_text())
    todo = [{"id": i["id"], "title": i["title"], "source": i["source"], "text": (i.get("brief") or i.get("summary") or "")[:1500]}
            for k in ("stories", "builds", "repos", "papers") for i in issue.get(k, []) if not i.get("why")]
    total = len(todo)
    todo = todo[:15]  # best stories first; a small batch finishes in about 2 minutes, the next run does the rest
    history = json.loads(BITES_HISTORY.read_text()) if BITES_HISTORY.exists() else []
    out = Path(folder)
    (out / "todo.json").write_text(json.dumps(todo, ensure_ascii=False, indent=1))
    (out / "instructions.md").write_text(
        PROMPT.replace("Return ONLY valid JSON", "Do not return lede, wordOfDay or trends. Return ONLY valid JSON")
        + "\n(The stories are in todo.json.)\n\nALSO add a top-level \"bites\" list: " + BITES_PROMPT
        + json.dumps(history[-150:], ensure_ascii=False))
    print(f"laptop todo: {len(todo)} of {total} items that need notes")


if __name__ == "__main__":
    if any(a.startswith("--laptop-todo=") for a in sys.argv):
        laptop_todo(next(a.split("=", 1)[1] for a in sys.argv if a.startswith("--laptop-todo=")))
        sys.exit(0)
    reapply() if "--reapply" in sys.argv else main()  # also: --date=YYYY-MM-DD to backfill a past day
