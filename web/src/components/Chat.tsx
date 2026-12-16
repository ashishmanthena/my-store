import { useEffect, useRef, useState } from "react";
import type { FormEvent, ReactNode } from "react";
import { API_URL, streamChat } from "../lib/streamChat.ts";
import type { ChatMessage, Usage } from "../lib/streamChat.ts";

// What the screen shows: a message, plus what we learned about it.
type UiMessage = ChatMessage & { usage?: Usage; error?: string; stopped?: boolean };

// Models write **bold** in markdown. Show it as bold, without using innerHTML.
// While an answer streams, a lone "**" waits for its partner, so hide it until it arrives.
function withBold(text: string): ReactNode[] {
  let t = text;
  if ((t.match(/\*\*/g) ?? []).length % 2 === 1) {
    const last = t.lastIndexOf("**");
    t = t.slice(0, last) + t.slice(last + 2);
  }
  return t.split(/(\*\*[^*]+\*\*)/g).map((part, i) =>
    part.startsWith("**") && part.endsWith("**") && part.length > 4 ? (
      <strong key={i}>{part.slice(2, -2)}</strong>
    ) : (
      part
    ),
  );
}

const tokens = (n: number) => n.toLocaleString("en-IN");

function friendlyError(status: number | null, fallback: string): string {
  if (status === 402) return "Out of credit, or the key hit its spending limit.";
  if (status === 429) return "Too many requests right now. Wait a moment and try again.";
  return fallback;
}

type Props = { onClose: () => void };

export function Chat({ onClose }: Props) {
  const [models, setModels] = useState<string[]>([]);
  const [model, setModel] = useState("");
  const [messages, setMessages] = useState<UiMessage[]>([]);
  const [input, setInput] = useState("");
  const [busy, setBusy] = useState(false);
  const abortRef = useRef<AbortController | null>(null);
  const endRef = useRef<HTMLDivElement>(null);

  // Load the model list from the API once.
  useEffect(() => {
    fetch(`${API_URL}/models`)
      .then((r) => r.json())
      .then((d: { models: string[] }) => {
        setModels(d.models);
        setModel(d.models[0] ?? "");
      })
      .catch(() => setModels([]));
  }, []);

  // Keep the newest message in view as text streams in.
  useEffect(() => {
    endRef.current?.scrollIntoView({ block: "end" });
  }, [messages]);

  // Change only the last message (the answer being streamed), using the updater form.
  function updateLast(change: (m: UiMessage) => UiMessage) {
    setMessages((prev) => prev.map((m, i) => (i === prev.length - 1 ? change(m) : m)));
  }

  async function send(e: FormEvent) {
    e.preventDefault();
    const question = input.trim();
    if (!question || busy || !model) return;

    // The model remembers nothing: send the whole conversation every time.
    // Skip failed or empty answers, and send only role and content.
    const history: ChatMessage[] = [
      ...messages.filter((m) => !m.error && m.content).map(({ role, content }) => ({ role, content })),
      { role: "user", content: question },
    ];

    setMessages((prev) => [...prev, { role: "user", content: question }, { role: "assistant", content: "" }]);
    setInput("");
    setBusy(true);
    const controller = new AbortController();
    abortRef.current = controller;

    try {
      await streamChat({ model, messages: history }, controller.signal, (event) => {
        if (event.type === "text") updateLast((m) => ({ ...m, content: m.content + event.text }));
        else if (event.type === "usage") updateLast((m) => ({ ...m, usage: event.usage }));
        else if (event.type === "error") updateLast((m) => ({ ...m, error: friendlyError(event.status, event.message) }));
      });
    } catch (err) {
      if (controller.signal.aborted) updateLast((m) => ({ ...m, stopped: true }));
      else updateLast((m) => ({ ...m, error: err instanceof Error && err.message !== "Failed to fetch" ? err.message : "Can't reach the store's API. Is it running?" }));
    } finally {
      setBusy(false);
      abortRef.current = null;
    }
  }

  function stop() {
    abortRef.current?.abort();
  }

  return (
    <section className="chat" aria-label="Shop assistant">
      <header className="chat-head">
        <h2>Shop assistant</h2>
        <label className="model">
          <span className="visually-hidden">Model</span>
          <select value={model} onChange={(e) => setModel(e.target.value)} disabled={busy} title={model}>
            {models.map((m) => (
              <option key={m} value={m}>{m}</option>
            ))}
          </select>
        </label>
        <button type="button" className="close" onClick={onClose} aria-label="Close chat">
          <svg width="16" height="16" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" aria-hidden="true">
            <path d="M4 4l8 8M12 4l-8 8" />
          </svg>
        </button>
      </header>

      <div className="messages" aria-live="polite">
        {messages.length === 0 && <p className="empty">Try “something for oily skin under ₹700”</p>}
        {messages.map((m, i) => (
          <div key={i} className={`msg ${m.role}`}>
            <p>{m.content ? withBold(m.content) : busy && i === messages.length - 1 ? "…" : ""}</p>
            {m.stopped && <p className="label">Stopped</p>}
            {m.error && <p className="label error">{m.error}</p>}
            {m.usage && (
              <p className="label">
                {tokens(m.usage.prompt_tokens)} in · {tokens(m.usage.completion_tokens)} out ·{" "}
                {m.usage.cost === null ? "cost unknown" : `$${m.usage.cost.toFixed(6)}`}
              </p>
            )}
          </div>
        ))}
        <div ref={endRef} />
      </div>

      <form className="composer" onSubmit={send}>
        <input
          value={input}
          onChange={(e) => setInput(e.target.value)}
          placeholder="Ask about a product"
          maxLength={4000}
          aria-label="Your question"
        />
        {busy ? (
          <button type="button" className="stop" onClick={stop}>Stop</button>
        ) : (
          <button type="submit" disabled={!input.trim() || !model}>Send</button>
        )}
      </form>
    </section>
  );
}
