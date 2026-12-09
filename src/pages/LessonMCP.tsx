import { useState } from 'react'

/* ---------------------------------------------------------- a tiny fake wardrobe REST API, in the browser */

const CLOSET = [
  { id: 1, type: 'shirt', color: 'navy', name: 'Oxford shirt' },
  { id: 2, type: 'jeans', color: 'blue', name: 'Slim jeans' },
  { id: 3, type: 'hoodie', color: 'olive', name: 'Zip hoodie' },
  { id: 4, type: 'tshirt', color: 'white', name: 'Crew-neck tee' },
]

const ENDPOINTS = [
  { method: 'GET', path: '/items', note: 'List all clothes' },
  { method: 'GET', path: '/items?color=navy', note: 'Filter with a query' },
  { method: 'GET', path: '/items/3', note: 'One item by id' },
  { method: 'GET', path: '/items/99', note: 'An id that does not exist' },
  { method: 'POST', path: '/items', note: 'Add a new item (has a body)' },
  { method: 'DELETE', path: '/items/4', note: 'Remove an item' },
]

function fakeServer(method: string, path: string): { status: number; text: string; body: unknown } {
  const [route, query] = path.split('?')
  const id = Number(route.split('/')[2])
  if (method === 'GET' && route === '/items') {
    const color = new URLSearchParams(query).get('color')
    return { status: 200, text: 'OK', body: color ? CLOSET.filter((c) => c.color === color) : CLOSET }
  }
  if (method === 'GET' && id) {
    const item = CLOSET.find((c) => c.id === id)
    return item ? { status: 200, text: 'OK', body: item } : { status: 404, text: 'Not Found', body: { error: 'item 99 not found' } }
  }
  if (method === 'POST') return { status: 201, text: 'Created', body: { id: 5, type: 'jacket', color: 'black', name: 'Bomber jacket' } }
  if (method === 'DELETE') return { status: 204, text: 'No Content', body: null }
  return { status: 405, text: 'Method Not Allowed', body: null }
}

function RestPlayground() {
  const [pick, setPick] = useState(0)
  const ep = ENDPOINTS[pick]
  const res = fakeServer(ep.method, ep.path)
  const reqBody = ep.method === 'POST' ? '\n\n{ "type": "jacket", "color": "black", "name": "Bomber jacket" }' : ''
  return (
    <div className="rest-play">
      <div className="chips" role="group" aria-label="Choose a request">
        {ENDPOINTS.map((e, i) => (
          <button key={e.method + e.path} aria-pressed={pick === i} onClick={() => setPick(i)}>
            <span className={`m m-${e.method.toLowerCase()}`}>{e.method}</span> {e.path}
          </button>
        ))}
      </div>
      <p className="pg-note">{ep.note}</p>
      <div className="rp-panes">
        <div>
          <p className="rp-label">Request (what the client sends)</p>
          <pre className="code">{`${ep.method} ${ep.path} HTTP/1.1\nHost: api.my-wardrobe.app\nAuthorization: Bearer <your API key>\nContent-Type: application/json${reqBody}`}</pre>
        </div>
        <div>
          <p className="rp-label">Response (what the server sends back)</p>
          <pre className="code">{`HTTP/1.1 ${res.status} ${res.text}\nContent-Type: application/json\n\n${res.body === null ? '(empty)' : JSON.stringify(res.body, null, 2)}`}</pre>
        </div>
      </div>
    </div>
  )
}

/* ---------------------------------------------------------- step through one MCP tool call */

const BOXES = ['You', 'Claude (host)', 'MCP client', 'Your MCP server', 'Your REST API', 'Database']

const TRACE = [
  { from: 0, to: 1, title: 'You ask a question', detail: '"What navy clothes do I have for tomorrow\'s meeting?"' },
  { from: 2, to: 3, title: 'At startup, Claude already asked: what tools do you have?', detail: 'JSON-RPC message  {"method": "tools/list"}  →  the server answers with search_items, add_item and their input schemas.' },
  { from: 1, to: 2, title: 'Claude decides to use a tool', detail: 'It picks search_items with {"color": "navy"}. Claude never touches your API directly.' },
  { from: 2, to: 3, title: 'The MCP client sends the call', detail: '{"jsonrpc": "2.0", "method": "tools/call", "params": {"name": "search_items", "arguments": {"color": "navy"}}}' },
  { from: 3, to: 4, title: 'Your MCP server calls your REST API', detail: 'Inside the tool function:  GET /items?color=navy  with the API key from its settings.' },
  { from: 4, to: 5, title: 'The API reads the database', detail: 'SELECT * FROM items WHERE color = \'navy\';' },
  { from: 4, to: 3, title: 'The API answers with JSON', detail: '200 OK  [{"id": 1, "type": "shirt", "color": "navy", "name": "Oxford shirt"}]' },
  { from: 3, to: 2, title: 'The MCP server returns the tool result', detail: 'It turns the JSON into a short, clean result for Claude: "1 item: Oxford shirt (navy)".' },
  { from: 1, to: 0, title: 'Claude answers you', detail: '"You have a navy Oxford shirt. Pair it with your slim blue jeans for the meeting."' },
]

function ToolCallTrace() {
  const [s, setS] = useState(0)
  const step = TRACE[s]
  return (
    <div className="trace">
      <ol className="trace-boxes">
        {BOXES.map((b, i) => (
          <li key={b} className={i === step.from ? 'from' : i === step.to ? 'to' : ''}>{b}</li>
        ))}
      </ol>
      <div className="trace-step">
        <p className="rp-label">Step {s + 1} of {TRACE.length}: {BOXES[step.from]} → {BOXES[step.to]}</p>
        <p className="trace-title">{step.title}</p>
        <pre className="code small">{step.detail}</pre>
        <div className="quiz-btns">
          <button className="pill" onClick={() => setS(Math.max(0, s - 1))} disabled={s === 0}>Back</button>
          <button className="pill solid" onClick={() => setS((s + 1) % TRACE.length)}>{s + 1 < TRACE.length ? 'Next step' : 'Start again'}</button>
        </div>
      </div>
    </div>
  )
}

/* ---------------------------------------------------------- code */

const CODE_API = `# wardrobe_api.py: a normal REST API (any language works; this is Python + FastAPI)
# pip install fastapi uvicorn
from fastapi import FastAPI, HTTPException, Header
from pydantic import BaseModel

app = FastAPI()
API_KEY = "dev-key-change-me"
ITEMS = {1: {"id": 1, "type": "shirt", "color": "navy", "name": "Oxford shirt"}}

class NewItem(BaseModel):
    type: str
    color: str
    name: str

def check(key: str | None):
    if key != f"Bearer {API_KEY}":
        raise HTTPException(401, "bad API key")

@app.get("/items")                                   # GET /items?color=navy
def list_items(color: str | None = None, authorization: str | None = Header(None)):
    check(authorization)
    return [i for i in ITEMS.values() if color is None or i["color"] == color]

@app.get("/items/{item_id}")                         # GET /items/1
def get_item(item_id: int, authorization: str | None = Header(None)):
    check(authorization)
    if item_id not in ITEMS:
        raise HTTPException(404, "not found")
    return ITEMS[item_id]

@app.post("/items", status_code=201)                 # POST /items  (JSON body)
def add_item(item: NewItem, authorization: str | None = Header(None)):
    check(authorization)
    new_id = max(ITEMS) + 1
    ITEMS[new_id] = {"id": new_id, **item.model_dump()}
    return ITEMS[new_id]

# run:  uvicorn wardrobe_api:app --port 8001`

const CODE_MCP = `# wardrobe_mcp.py: an MCP server that wraps the REST API above
# pip install "mcp[cli]" httpx      (official MCP Python SDK, version 2)
import httpx
from mcp.server.mcpserver import MCPServer

API = "http://localhost:8001"
HEADERS = {"Authorization": "Bearer dev-key-change-me"}
mcp = MCPServer("wardrobe")

@mcp.tool()
def search_items(color: str | None = None) -> list[dict]:
    """Find clothes in the user's wardrobe. Optionally filter by color, e.g. 'navy'."""
    r = httpx.get(f"{API}/items", params={"color": color} if color else None, headers=HEADERS)
    r.raise_for_status()
    return r.json()

@mcp.tool()
def add_item(type: str, color: str, name: str) -> dict:
    """Add a new piece of clothing to the wardrobe."""
    r = httpx.post(f"{API}/items", json={"type": type, "color": color, "name": name}, headers=HEADERS)
    r.raise_for_status()
    return r.json()

@mcp.resource("wardrobe://summary")
def summary() -> str:
    """A short text summary of the whole wardrobe, for context."""
    items = httpx.get(f"{API}/items", headers=HEADERS).json()
    return f"{len(items)} items: " + ", ".join(f"{i['color']} {i['type']}" for i in items)

if __name__ == "__main__":
    mcp.run()                              # local: talks over stdio
    # mcp.run(transport="streamable-http")  # as a web service: http://localhost:8000/mcp`

const CODE_CONNECT = `# 1. Test it with the official inspector (opens a web page)
npx @modelcontextprotocol/inspector python wardrobe_mcp.py

# 2. Add it to Claude Code (local, stdio)
claude mcp add wardrobe -- python wardrobe_mcp.py

# 3. Or run it as a service and add it by URL (remote, HTTP)
python wardrobe_mcp.py            # with transport="streamable-http"
claude mcp add --transport http wardrobe http://localhost:8000/mcp`

const QUIZ = [
  { q: 'To add a new item through a REST API, which method is normal?', options: ['GET', 'POST', 'DELETE'], answer: 1, why: 'POST creates something new. GET only reads. DELETE removes.' },
  { q: 'The API replies 401. What went wrong?', options: ['The item was not found', 'Authentication failed (bad or missing key)', 'The server crashed'], answer: 1, why: '401 = not authenticated. 404 = not found. 500 = server error.' },
  { q: 'Do you need to write a new REST API just to build an MCP server?', options: ['Yes, always one per tool', 'No. The MCP server can call APIs that already exist', 'Yes, MCP only works with GraphQL'], answer: 1, why: 'An MCP server is usually a thin wrapper around APIs you (or someone else) already have.' },
  { q: 'Your API has 12 endpoints. How many MCP tools should you make?', options: ['Exactly 12, one per endpoint', 'A few task-shaped tools, like search_items or plan_outfit', 'One giant tool that does everything'], answer: 1, why: 'Design tools around what the AI needs to do. One tool can call several endpoints.' },
  { q: 'Which transport do you use when the MCP server runs on a remote server?', options: ['stdio', 'Streamable HTTP', 'Bluetooth'], answer: 1, why: 'stdio is for a local program started by the app. Streamable HTTP is for a server reached by URL.' },
]

function MiniQuiz({ onDone }: { onDone: () => void }) {
  const [i, setI] = useState(0)
  const [pick, setPick] = useState<number | null>(null)
  const [score, setScore] = useState(0)
  if (i >= QUIZ.length) {
    return (
      <div className="quiz-card done">
        <p className="quiz-big">{score} / {QUIZ.length}</p>
        <p>{score >= 4 ? 'You understand how REST and MCP fit together.' : 'Step through the tool-call trace once more, then retry.'}</p>
        <button className="pill solid" onClick={() => { setI(0); setScore(0) }}>Try again</button>
      </div>
    )
  }
  const it = QUIZ[i]
  return (
    <div className="quiz-card">
      <p className="quiz-count">{i + 1} / {QUIZ.length}</p>
      <p className="quiz-q">{it.q}</p>
      <div className="bite-opts">
        {it.options.map((o, n) => {
          const state = pick === null ? '' : n === it.answer ? 'right' : n === pick ? 'wrong' : 'dim'
          return <button key={o} className={`bite-opt ${state}`} disabled={pick !== null} onClick={() => { setPick(n); if (n === it.answer) setScore((s) => s + 1) }}>{o}</button>
        })}
      </div>
      {pick !== null && (
        <>
          <p className="quiz-why">{it.why}</p>
          <button className="pill solid" onClick={() => { const n = i + 1; setI(n); setPick(null); if (n >= QUIZ.length) onDone() }}>{i + 1 < QUIZ.length ? 'Next' : 'See score'}</button>
        </>
      )}
    </div>
  )
}

function Code({ code, label }: { code: string; label: string }) {
  const [copied, setCopied] = useState(false)
  return (
    <div className="code-wrap">
      <p className="rp-label">{label}</p>
      <button className="pill code-copy" onClick={() => { navigator.clipboard?.writeText(code); setCopied(true) }}>{copied ? 'Copied' : 'Copy'}</button>
      <pre className="code"><code>{code}</code></pre>
    </div>
  )
}

/* ---------------------------------------------------------- the lesson */

export default function LessonMCP({ onClose, onDone, done }: { onClose: () => void; onDone: () => void; done: boolean }) {
  return (
    <article className="lesson" id="lesson">
      <div className="lesson-head">
        <p className="pg-kicker">Level 9 · about 25 minutes · hands-on</p>
        <h2 className="pg-title small">Build an MCP server, for real</h2>
        <button className="pill" onClick={onClose}>Close lesson</button>
      </div>

      <div className="step">
        <span className="step-n">1 · Meme</span>
        <figure className="meme">
          <p className="meme-top">Claude: "I can't see your closet."</p>
          <p className="meme-bottom">You, 40 lines of Python later: claude mcp add wardrobe</p>
          <figcaption>Claude: "You own 14 black T-shirts. Wear the navy one."</figcaption>
        </figure>
      </div>

      <div className="step">
        <span className="step-n">2 · REST API in simple words</span>
        <div className="meaning">
          <div className="meaning-card"><h3>A menu of URLs</h3><p>A REST API is a program on a server. Each URL is an "endpoint", like <code>/items</code> or <code>/items/3</code>. Apps talk to it over HTTP, the same way your browser loads a page.</p></div>
          <div className="meaning-card"><h3>A verb + a URL</h3><p><b>GET</b> reads, <b>POST</b> creates, <b>PUT/PATCH</b> updates, <b>DELETE</b> removes. Data goes in and out as JSON. A header carries your API key.</p></div>
          <div className="meaning-card"><h3>A status code back</h3><p><b>200</b> OK · <b>201</b> created · <b>400</b> bad request · <b>401</b> wrong key · <b>404</b> not found · <b>500</b> server error.</p></div>
        </div>
        <p className="lesson-try">Try it: pick a request and see exactly what goes over the wire.</p>
        <RestPlayground />
      </div>

      <div className="step">
        <span className="step-n">3 · MCP in simple words</span>
        <div className="meaning">
          <div className="meaning-card"><h3>Why MCP exists</h3><p>An AI model can't call your API by itself. MCP (Model Context Protocol) is one standard plug, so any AI app (Claude, IDEs, agents) can use any tool you build.</p></div>
          <div className="meaning-card"><h3>Three roles</h3><p><b>Host</b>: the AI app (Claude). <b>Client</b>: the connector inside the host, one per server. <b>Server</b>: your program that offers tools.</p></div>
          <div className="meaning-card"><h3>What a server offers</h3><p><b>Tools</b>: actions the AI can run (search_items). <b>Resources</b>: data it can read (wardrobe://summary). <b>Prompts</b>: ready-made templates.</p></div>
        </div>
        <div className="meaning two">
          <div className="meaning-card"><h3>How they talk</h3><p>Messages are JSON-RPC 2.0: small JSON objects like <code>tools/list</code> and <code>tools/call</code>. You almost never write them by hand; the SDK does it.</p></div>
          <div className="meaning-card"><h3>Two ways to connect</h3><p><b>stdio</b>: the AI app starts your server as a local program. <b>Streamable HTTP</b>: your server runs as a web service at a URL, so it can live in the cloud.</p></div>
        </div>
      </div>

      <div className="step">
        <span className="step-n">4 · How MCP and REST connect</span>
        <div className="answer-box">
          <p><b>"How many REST services do I need for one MCP server?"</b> Usually <b>zero new ones.</b> An MCP server is a thin adapter: each tool is a small function that calls APIs you already have, or someone else's (GitHub, Google Calendar, Stripe).</p>
          <ul>
            <li><b>One MCP server per system:</b> one for your wardrobe app, one for GitHub, and so on.</li>
            <li><b>A few task-shaped tools, not one per endpoint.</b> 12 endpoints might become 4 tools. One tool (plan_outfit) can call 3 endpoints.</li>
            <li><b>Write a REST API only if none exists</b>, or let the MCP server read your database directly for small projects.</li>
            <li><b>Keep secrets in the MCP server</b> (API keys in its settings), never in the prompt.</li>
          </ul>
        </div>
        <p className="lesson-try">Step through one real tool call, box by box:</p>
        <ToolCallTrace />
      </div>

      <div className="step">
        <span className="step-n">5 · Build it: the REST API</span>
        <Code code={CODE_API} label="wardrobe_api.py (tested)" />
      </div>

      <div className="step">
        <span className="step-n">6 · Build it: the MCP server</span>
        <Code code={CODE_MCP} label="wardrobe_mcp.py (tested with mcp 2.3)" />
        <p className="pg-note">The function name becomes the tool name. The docstring becomes the description Claude reads, so write it clearly. The type hints become the input schema.</p>
      </div>

      <div className="step">
        <span className="step-n">7 · Connect it and run it as a service</span>
        <Code code={CODE_CONNECT} label="terminal" />
        <ol className="task">
          <li>Run the API: <code>uvicorn wardrobe_api:app --port 8001</code></li>
          <li>Open the inspector, call <code>search_items</code> with color "navy", and check the result.</li>
          <li>Add it to Claude Code, then ask: "What navy clothes do I own?"</li>
          <li>To share it: run it with <code>transport="streamable-http"</code> in a container on any cloud (Cloud Run, Fly, Render), put it behind HTTPS, and check an auth token on every request.</li>
        </ol>
      </div>

      <div className="step">
        <span className="step-n">8 · Quick check</span>
        <MiniQuiz onDone={onDone} />
      </div>

      <div className="lesson-end">
        {done ? <p className="done-msg">Level 9 done. Next: connect wardrobe-mcp to your real photo data.</p> : <p className="pg-note">Finish the quick check to mark this level done.</p>}
      </div>
    </article>
  )
}
