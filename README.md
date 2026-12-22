# Your store (name coming soon)

A small, invented online store for skincare and personal care, with an AI shop assistant.
Built during a five-week internship. All products, brands and data are made up.

**Live:** https://my-store.ashish-manthena.workers.dev (the API sleeps after 15 minutes idle, so the first answer can take up to a minute)

## Parts

| Folder | What | Port |
|---|---|---|
| `web/` | React + Vite + TypeScript: the store and the chat | 5173 |
| `api-node/` | Node + Express in TypeScript: products and the streaming chat | 8001 |
| `api-node/data/catalogue.json` | The invented catalogue | |
| `api-node/src/prompt.ts` | The shop assistant's system prompt, built on the server | |
| `tests/questions.md` | 5 test questions, run after every prompt change | |

## Run it

```bash
# 1. The API (Node 24+ runs .ts files directly)
cd api-node
cp .env.example .env     # paste your OpenRouter key into .env
npm install
npm run dev

# 2. The page, in a second terminal
cd web
cp .env.example .env
npm install
npm run dev
```

Open http://localhost:5173.

### The database

Postgres runs in Docker, so Docker Desktop must be open. `DATABASE_URL` in `api-node/.env` says where it is.

```bash
docker compose up -d db                                                  # start it
docker compose exec -T db psql -U postgres -d store < db/schema.sql      # create the tables
cd api-node && npm run seed                                              # add the catalogue and 10 made-up orders
```

### The API in Docker

```bash
cd api-node
docker build -t store-api .
docker run -p 8001:8001 --env-file .env store-api
```

The key is passed in when the container runs. `.dockerignore` keeps `.env` out of the image.

## How the chat works

`POST /chat` takes `{ model, messages }` and answers as server-sent events, one JSON object per `data:` line:

```
data: {"type":"text","text":"For oily"}
data: {"type":"usage","usage":{"prompt_tokens":5210,"completion_tokens":160,"cost":0.00061}}
data: {"type":"done"}
```

- The browser keeps the conversation and sends all of it each time; the model remembers nothing.
- Stop aborts the fetch in the browser; the server sees the connection close and aborts its OpenRouter call, so a stopped answer stops costing.
- The OpenRouter key lives only in `api-node/.env`. Only `VITE_API_URL` (not a secret) is in `web/.env`.

## Log

- **Week 2, Mon 14 Dec:** streaming chat with Stop, conversation history, and tokens and cost under each answer.
- **Week 2, Tue (done Wed 16 Dec):** products API, product grid with category and skin-type filters, detail view, chat as a side panel (full screen on phones), system prompt with the catalogue, 5 test questions.
- **Week 2, Wed 16 Dec:** triage mode, readable errors, one retry for 429 and 5xx, long chats trimmed, 3 sample complaints.
- **Week 2, Thu–Fri (done Fri 18 Dec):** Dockerfile for the API, API on Render, page on Cloudflare, CORS locked to the live page. Picked Claude Haiku 5.5 after it passed all 5 shop questions and 3 complaints, at about $0.0004 a message.
