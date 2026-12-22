import express from "express";
import type { Request, Response } from "express";
import cors from "cors";
import OpenAI from "openai";
import { PRODUCTS, findProduct } from "./catalogue.ts";
import { trimHistory } from "./history.ts";
import { SHOP_PROMPT, TRIAGE_PROMPT } from "./prompt.ts";
import { readTriage } from "./triage.ts";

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
  // The SDK retries twice on its own by default. We do one retry ourselves, below, so we can see it.
  maxRetries: 0,
});

// ---------- the chat contract ----------
type ChatMessage = { role: "user" | "assistant"; content: string };
type Mode = "shop" | "triage";
const PROMPTS: Record<Mode, string> = { shop: SHOP_PROMPT, triage: TRIAGE_PROMPT };

// Everything the browser sends is untrusted, so check its shape before using it.
function readChatBody(body: unknown): { model: string; mode: Mode; messages: ChatMessage[] } | string {
  if (typeof body !== "object" || body === null) return "Body must be JSON.";
  const { model, mode = "shop", messages } = body as { model?: unknown; mode?: unknown; messages?: unknown };
  if (typeof model !== "string" || !MODELS.includes(model)) return "Unknown model.";
  if (mode !== "shop" && mode !== "triage") return "mode must be shop or triage.";
  if (!Array.isArray(messages) || messages.length === 0 || messages.length > 200) {
    return "messages must be a list of 1 to 200 messages.";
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
  return { model, mode, messages: messages as ChatMessage[] };
}

// ---------- errors people understand ----------
// The status comes from OpenRouter. null means we never reached it.
function explain(status: number | null): string {
  if (status === 402) return "The assistant is out of credit right now. Please try again later.";
  if (status === 429) return "The assistant is busy right now. Wait a few seconds and try again.";
  if (status === 400 || status === 404) return "That model isn't available right now. Pick another one.";
  if (status === 401 || status === 403) return "The assistant isn't set up correctly. Please tell the store.";
  if (status === null) return "The assistant couldn't be reached. Check your connection and try again.";
  if (status >= 500) return "The model's provider is having problems. Try again, or pick another model.";
  return "The assistant couldn't answer. Try again.";
}

// Busy (429) and server errors (5xx) often pass in a second. Anything else will fail again.
const worthRetrying = (status: number | null) => status === 429 || (status !== null && status >= 500);
const RETRY_WAIT_MS = 1500;

// ---------- the app ----------
const app = express();
app.use(cors({ origin: WEB_ORIGIN }));
app.use(express.json({ limit: "200kb" }));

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
  const { model, mode } = parsed;

  // Long chats: keep the newest messages that fit, drop the oldest.
  const { kept, dropped } = trimHistory(parsed.messages);
  const messages = [{ role: "system" as const, content: PROMPTS[mode] }, ...kept];

  // 1. Tell the browser a stream is coming, and send the headers now.
  res.setHeader("Content-Type", "text/event-stream");
  res.setHeader("Cache-Control", "no-cache");
  res.setHeader("Connection", "keep-alive");
  res.flushHeaders();

  // One event = one "data:" line plus a blank line.
  const send = (event: object) => res.write(`data: ${JSON.stringify(event)}\n\n`);
  if (dropped > 0) send({ type: "trimmed", dropped });

  // 2. If the browser goes away (Stop, closed tab) before we finish, cancel the OpenRouter call too.
  const abort = new AbortController();
  res.on("close", () => {
    if (!res.writableEnded) abort.abort();
  });

  // Once any text has gone to the browser, we never retry: the shopper would see the answer twice.
  let sentText = false;
  // Triage: half a form is no use to anyone, so collect the whole answer here and check it at the end.
  let formText = "";

  for (let attempt = 1; attempt <= 2; attempt++) {
    try {
      formText = ""; // a retry starts with an empty form
      // 3. Ask OpenRouter for a stream.
      const stream = await client.chat.completions.create(
        { model, stream: true, messages },
        { signal: abort.signal },
      );

      // 4. Pass each piece on as it arrives.
      for await (const chunk of stream) {
        const text = chunk.choices[0]?.delta?.content;
        if (text && mode === "triage") {
          formText += text;
        } else if (text) {
          sentText = true;
          send({ type: "text", text });
        }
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
      if (abort.signal.aborted) {
        console.log("Stopped by the browser; OpenRouter call cancelled.");
        break;
      }
      if (mode === "triage") {
        // 5. Only a form that passes every check reaches the page.
        const result = readTriage(formText);
        if (typeof result === "string") {
          console.error("Triage form refused:", result);
          send({ type: "error", status: null, message: "The AI's answer didn't fit the form. Try again." });
          break;
        }
        send({ type: "triage", triage: result });
      }
      send({ type: "done" });
      break;
    } catch (err) {
      if (abort.signal.aborted) {
        console.log("Stopped by the browser; OpenRouter call cancelled.");
        break;
      }
      // The HTTP status from OpenRouter, or null if we never got a reply.
      const status = err instanceof OpenAI.APIError && typeof err.status === "number" ? err.status : null;
      console.error(`Chat failed (attempt ${attempt}):`, status, err instanceof Error ? err.message : err);

      if (attempt === 1 && !sentText && worthRetrying(status)) {
        console.log(`Retrying once in ${RETRY_WAIT_MS} ms`);
        await new Promise((resolve) => setTimeout(resolve, RETRY_WAIT_MS));
        if (abort.signal.aborted) break; // the browser left while we waited
        continue;
      }
      // Headers are already sent, so the error travels as an event, not a status code.
      const message = sentText ? "The answer was cut off before it finished. Try asking again." : explain(status);
      send({ type: "error", status, message });
      break;
    }
  }
  res.end();
});

app.listen(PORT, () => {
  console.log(`Node API on http://localhost:${PORT} · allowing ${WEB_ORIGIN} · models: ${MODELS.join(", ")}`);
});
