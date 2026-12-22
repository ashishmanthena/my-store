// Talks to POST /chat and reads the answer as a stream of events.

export const API_URL = import.meta.env.VITE_API_URL ?? "http://localhost:8001";

export type ChatMessage = { role: "user" | "assistant"; content: string };

export type Usage = { prompt_tokens: number; completion_tokens: number; cost: number | null };

export type Mode = "shop" | "triage";

// The checked form from the API (see api-node/src/triage.ts).
export type Triage = { type: string; urgency: string; issue: string; reply: string };

export type ChatEvent =
  | { type: "text"; text: string }
  | { type: "triage"; triage: Triage }
  | { type: "usage"; usage: Usage }
  | { type: "trimmed"; dropped: number }
  | { type: "error"; status: number | null; message: string }
  | { type: "done" };

export async function streamChat(
  body: { model: string; mode: Mode; messages: ChatMessage[] },
  signal: AbortSignal,
  onEvent: (event: ChatEvent) => void,
): Promise<void> {
  const res = await fetch(`${API_URL}/chat`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
    signal,
  });

  // A 400 comes back as plain JSON, before any stream starts.
  if (!res.ok || !res.body) {
    const data = await res.json().catch(() => ({}));
    throw new Error(data.error ?? `The API answered ${res.status}.`);
  }

  // EventSource only does GET, so read the body ourselves.
  const reader = res.body.pipeThrough(new TextDecoderStream()).getReader();
  let buffer = "";
  for (;;) {
    const { value, done } = await reader.read();
    if (done) break;
    buffer += value;
    // A chunk can hold half an event or several. Events end with a blank line;
    // the last piece may be unfinished, so keep it for next time.
    const events = buffer.split("\n\n");
    buffer = events.pop() ?? "";
    for (const raw of events) {
      const line = raw.trim();
      if (!line.startsWith("data:")) continue;
      onEvent(JSON.parse(line.slice("data:".length)) as ChatEvent);
    }
  }
}
