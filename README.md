# AI Productivity Assistant

A conversational AI agent built with **Node.js**, **OpenAI** function-calling, **SQLite**, and **React**.

It demonstrates the core pattern behind modern AI agents: an LLM that decides when to call real-world tools, executes them, sees the results, and replies with grounded answers — all streamed token-by-token to a clean chat UI.

## Features

- **Conversational AI agent** using OpenAI's function-calling API
- **5 integrated tools:**
  - `get_weather` — current weather for any city (Open-Meteo, no key needed)
  - `add_todo` / `list_todos` / `complete_todo` — persistent task list (SQLite)
  - `get_news` — top headlines (NewsAPI with Hacker News fallback)
  - `set_reminder` / `list_reminders` — schedule reminders (node-cron)
  - `web_search` — live web search (Tavily)
- **Streaming responses** — tokens render in real time
- **Multi-turn conversation memory** — full history persisted in SQLite
- **Tool-call visualization** — see exactly which tool the AI invoked, with arguments and results
- **Per-session isolation** — each browser gets its own session id and data

## Architecture

```
+---------+      SSE stream       +-----------+      function calls
| React   | <-------------------> | Express   | <-------------------> [ tools ]
| client  |   POST /api/chat      | server    |                       weather, todos,
+---------+                       +-----------+                       news, reminders,
                                       |                              web search
                                       v
                                  [ SQLite ]
                                  sessions, messages,
                                  todos, reminders
```

Per user message, the server runs a tool-calling loop:

1. Stream from `chat.completions` with the user's history.
2. If the model returns `tool_calls`, execute each tool and stream the result to the client.
3. Append tool results to the conversation and loop until the model produces a final text reply.

## Tech stack

| Layer    | Tech                                 |
| -------- | ------------------------------------ |
| Backend  | Node.js (ESM), Express, better-sqlite3, OpenAI SDK, node-cron |
| Frontend | React 18, Vite, plain CSS (no framework) |
| Database | SQLite (single file, zero setup)     |
| Deploy   | Render (server) + Vercel/Render (client) |

## Setup

### Prerequisites

- Node.js 18+
- An [OpenAI API key](https://platform.openai.com/api-keys)
- (Optional) A free [Tavily API key](https://tavily.com) for `web_search`
- (Optional) A free [NewsAPI key](https://newsapi.org) for broader news

### 1. Install backend

```bash
cd server
npm install
cp .env.example .env
# open .env and paste your OPENAI_API_KEY
npm run dev
```

The API will start on http://localhost:3001.

### 2. Install frontend

In a separate terminal:

```bash
cd client
npm install
npm run dev
```

Open http://localhost:5173.

## Example prompts

- "What's the weather in Mumbai and Tokyo?"
- "Add 'finish the chatbot project' to my todos."
- "Show me all my pending tasks."
- "What's the top tech news today?"
- "Remind me to take a break in 25 minutes."
- "Search the web for the latest React 19 features."
- "What's the weather in Delhi, and add 'carry an umbrella' to my todos if it's raining."

The last one is the magic moment — the AI calls `get_weather`, reads the result, decides whether to call `add_todo`, and only then replies. This is the **agentic** behavior worth showing off.

## Project structure

```
ai-productivity-assistant/
├── server/
│   ├── src/
│   │   ├── index.js              # Express app entry
│   │   ├── db.js                 # SQLite schema + helpers
│   │   ├── routes/chat.js        # /api/chat - streaming + tool-call loop
│   │   └── tools/
│   │       ├── index.js          # Tool registry
│   │       ├── weather.js
│   │       ├── todos.js
│   │       ├── news.js
│   │       ├── reminders.js
│   │       └── webSearch.js
│   ├── package.json
│   └── .env.example
└── client/
    ├── src/
    │   ├── App.jsx               # Main chat container + SSE parser
    │   ├── components/
    │   │   ├── Message.jsx
    │   │   └── ToolCall.jsx      # Expandable tool-call badge
    │   ├── styles.css
    │   └── main.jsx
    ├── index.html
    ├── vite.config.js
    └── package.json
```

## Deployment

### Backend on Render

1. Push this repo to GitHub.
2. On [Render](https://render.com), create a new Web Service.
3. Settings:
   - **Root Directory:** `server`
   - **Build Command:** `npm install`
   - **Start Command:** `npm start`
   - **Environment:** add `OPENAI_API_KEY` (and optionally `TAVILY_API_KEY`, `NEWS_API_KEY`).
4. Add a persistent disk (1 GB free) mounted at `/opt/render/project/src/server` so the SQLite file survives restarts.

### Frontend on Vercel

1. On [Vercel](https://vercel.com), import the repo.
2. Settings:
   - **Root Directory:** `client`
   - **Framework Preset:** Vite
3. Update `vite.config.js` proxy or replace `/api` calls in `App.jsx` with your Render backend URL before deploying.

## What this project demonstrates

This is a complete, production-shaped example of an AI agent — useful when interviewers ask you to "tell me about a project where you used an LLM."

Talking points:
- **Function calling / tool use** is the foundation of modern AI agents (GPTs, Copilot, etc.).
- **Server-Sent Events** for token-level streaming over a single HTTP connection.
- **Multi-turn memory** with full conversation history persisted to SQLite.
- **Stateful tools** (todos, reminders) that share the user's session.
- **Graceful fallbacks** (Hacker News when no NewsAPI key, friendly error when no Tavily key).

## License

MIT
