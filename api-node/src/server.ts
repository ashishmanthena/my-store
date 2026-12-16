import express from "express";
import type { Request, Response } from "express";
import cors from "cors";
import OpenAI from "openai";
import { PRODUCTS, findProduct } from "./catalogue.ts";
import { SHOP_PROMPT } from "./prompt.ts";

// ---------- settings, read from .env at run time ----------
const PORT = Number(process.env.PORT ?? 8001);
const WEB_ORIGIN = process.env.WEB_ORIGIN ?? "http://localhost:5173";
const MODELS = (process.env.MODELS ?? "openai/gpt-4o-mini")
  .split(",")
  .map((m) => m.trim())
  .filter(Boolean);
const apiKey = process.env.OPENROUTER_API_KEY;
if (!apiKey) {
  console.error("OPENROUTER_API_KEY is missing. Copy api-node/.env.example to .env and add your key.");
  process.exit(1);
}

const client = new OpenAI({
  apiKey,
  baseURL: process.env.OPENROUTER_BASE_URL ?? "https://openrouter.ai/api/v1",
});

// ---------- the chat contract ----------
type ChatMessage = { role: "user" | "assistant"; content: string };

// Everything the browser sends is untrusted, so check its shape before using it.
function readChatBody(body: unknown): { model: string; messages: ChatMessage[] } | string {
  if (typeof body !== "object" || body === null) return "Body must be JSON.";
  const { model, messages } = body as { model?: unknown; messages?: unknown };
  if (typeof model !== "string" || !MODELS.includes(model)) return "Unknown model.";
  if (!Array.isArray(messages) || messages.length === 0 || messages.length > 50) {
    return "messages must be a list of 1 to 50 messages.";
  }
  for (const m of messages) {
    // Only user and assistant: the system prompt is added here on the server, never by the browser.
    if (
      typeof m !== "object" || m === null ||
      (m.role !== "user" && m.role !== "assistant") ||
      typeof m.content !== "string" || m.content.length > 4000
    ) {
      return "Each message needs a role (user or assistant) and content under 4000 characters.";
    }
  }
  return { model, messages: messages as ChatMessage[] };
}

// ---------- the app ----------
const app = express();
app.use(cors({ origin: WEB_ORIGIN }));
app.use(express.json({ limit: "100kb" }));

app.get("/models", (_req: Request, res: Response) => {
  res.json({ models: MODELS });
});

app.get("/products", (_req: Request, res: Response) => {
  res.json({ products: PRODUCTS });
});

app.get("/products/:id", (req: Request, res: Response) => {
  const product = findProduct(String(req.params.id));
  if (!product) {
    res.status(404).json({ error: "No product with that id." });
    return;
  }
  res.json({ product });
});

app.post("/chat", async (req: Request, res: Response) => {
  const parsed = readChatBody(req.body);
  if (typeof parsed === "string") {
    res.status(400).json({ error: parsed });
    return;
  }
  const { model, messages } = parsed;

  // 1. Tell the browser a stream is coming, and send the headers now.
  res.setHeader("Content-Type", "text/event-stream");
  res.setHeader("Cache-Control", "no-cache");
  res.setHeader("Connection", "keep-alive");
  res.flushHeaders();

  // One event = one "data:" line plus a blank line.
  const send = (event: object) => res.write(`data: ${JSON.stringify(event)}\n\n`);

  // 2. If the browser goes away (Stop, closed tab) before we finish, cancel the OpenRouter call too.
  const abort = new AbortController();
  res.on("close", () => {
    if (!res.writableEnded) abort.abort();
  });

  try {
    // 3. Ask OpenRouter for a stream.
    const stream = await client.chat.completions.create(
      // The system prompt (rules + catalogue) goes first, added here on the server.
      { model, stream: true, messages: [{ role: "system", content: SHOP_PROMPT }, ...messages] },
      { signal: abort.signal },
    );

    // 4. Pass each piece on as it arrives.
    for await (const chunk of stream) {
      const text = chunk.choices[0]?.delta?.content;
      if (text) send({ type: "text", text });

      // OpenRouter puts usage (tokens and cost) in the last chunk.
      if (chunk.usage) {
        const u = chunk.usage as OpenAI.CompletionUsage & { cost?: number };
        send({
          type: "usage",
          usage: { prompt_tokens: u.prompt_tokens, completion_tokens: u.completion_tokens, cost: u.cost ?? null },
        });
      }
    }
    // When the call is aborted, the loop simply ends, so check before saying "done".
    if (abort.signal.aborted) console.log("Stopped by the browser; OpenRouter call cancelled.");
    else send({ type: "done" });
  } catch (err) {
    if (abort.signal.aborted) {
      console.log("Stopped by the browser; OpenRouter call cancelled.");
    } else {
      const status = err instanceof OpenAI.APIError ? err.status : undefined;
      console.error("Chat failed:", status, err instanceof Error ? err.message : err);
      // Headers are already sent, so the error travels as an event, not a status code.
      send({ type: "error", status: status ?? null, message: "The model could not answer. Try again." });
    }
  } finally {
    res.end();
  }
});

app.listen(PORT, () => {
  console.log(`Node API on http://localhost:${PORT} · allowing ${WEB_ORIGIN} · models: ${MODELS.join(", ")}`);
});
