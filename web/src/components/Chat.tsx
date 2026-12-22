import { useEffect, useRef, useState } from "react";
import type { FormEvent, KeyboardEvent, ReactNode } from "react";
import { API_URL, streamChat } from "../lib/streamChat.ts";
import type { ChatMessage, Mode, Triage, Usage } from "../lib/streamChat.ts";

// What the screen shows: a message, plus what we learned about it.
type UiMessage = ChatMessage & { triage?: Triage; usage?: Usage; error?: string; stopped?: boolean; dropped?: number };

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

const COPY: Record<Mode, { empty: string; placeholder: string }> = {
  shop: { empty: "Try “something for oily skin under ₹700”", placeholder: "Ask about a product" },
  triage: {
    empty: "Paste a customer's message to get its type, urgency, likely issue and a suggested reply",
    placeholder: "Paste a customer message",
  },
};

// One checked complaint, shown as a form.
function TriageCard({ triage }: { triage: Triage }) {
  return (
    <dl className="triage">
      <div><dt>Type</dt><dd>{triage.type}</dd></div>
      <div><dt>Urgency</dt><dd className={`urgency ${triage.urgency}`}>{triage.urgency}</dd></div>
      <div className="wide"><dt>Likely issue</dt><dd>{triage.issue}</dd></div>
      <div className="wide"><dt>Suggested reply</dt><dd>{triage.reply}</dd></div>
    </dl>
  );
}

type Props = { onClose: () => void };

export function Chat({ onClose }: Props) {
  const [models, setModels] = useState<string[]>([]);
  const [model, setModel] = useState("");
  const [mode, setMode] = useState<Mode>("shop");
  // Two separate conversations, one per mode, so switching doesn't mix them.
  const [chats, setChats] = useState<Record<Mode, UiMessage[]>>({ shop: [], triage: [] });
  const [input, setInput] = useState("");
  const [busy, setBusy] = useState(false);
  const abortRef = useRef<AbortController | null>(null);
  const endRef = useRef<HTMLDivElement>(null);
  const messages = chats[mode];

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

  // Change only the last message of one conversation (the answer being streamed).
  function updateLast(m: Mode, change: (msg: UiMessage) => UiMessage) {
    setChats((prev) => ({ ...prev, [m]: prev[m].map((msg, i) => (i === prev[m].length - 1 ? change(msg) : msg)) }));
  }

  async function send(e?: FormEvent) {
    e?.preventDefault();
    const text = input.trim();
    if (!text || busy || !model) return;
    const m = mode; // remember which conversation this answer belongs to

    // Shop: the model remembers nothing, so send the whole conversation every time.
    // Triage: each complaint stands alone, so send only the new one.
    const history: ChatMessage[] =
      m === "triage"
        ? [{ role: "user", content: text }]
        : [
            ...messages.filter((x) => !x.error && x.content).map(({ role, content }) => ({ role, content })),
            { role: "user", content: text },
          ];

    setChats((prev) => ({ ...prev, [m]: [...prev[m], { role: "user", content: text }, { role: "assistant", content: "" }] }));
    setInput("");
    setBusy(true);
    const controller = new AbortController();
    abortRef.current = controller;

    try {
      await streamChat({ model, mode: m, messages: history }, controller.signal, (event) => {
        if (event.type === "text") updateLast(m, (x) => ({ ...x, content: x.content + event.text }));
        else if (event.type === "triage") updateLast(m, (x) => ({ ...x, triage: event.triage }));
        else if (event.type === "usage") updateLast(m, (x) => ({ ...x, usage: event.usage }));
        else if (event.type === "trimmed") updateLast(m, (x) => ({ ...x, dropped: event.dropped }));
        else if (event.type === "error") updateLast(m, (x) => ({ ...x, error: event.message }));
      });
    } catch (err) {
      if (controller.signal.aborted) updateLast(m, (x) => ({ ...x, stopped: true }));
      // fetch throws a TypeError when the connection fails or drops mid-answer.
      else if (err instanceof TypeError)
        updateLast(m, (x) => ({
          ...x,
          error: x.content
            ? "The connection dropped. The answer above is incomplete."
            : "Can't reach the store right now. Check your connection and try again.",
        }));
      else updateLast(m, (x) => ({ ...x, error: err instanceof Error ? err.message : "Something went wrong." }));
    } finally {
      setBusy(false);
      abortRef.current = null;
    }
  }

  // Enter sends; Shift+Enter starts a new line (handy for pasted complaints).
  function onKeyDown(e: KeyboardEvent<HTMLTextAreaElement>) {
    if (e.key === "Enter" && !e.shiftKey && !e.nativeEvent.isComposing) {
      e.preventDefault();
      void send();
    }
  }

  function stop() {
    abortRef.current?.abort();
  }

  return (
    <section className="chat" aria-label="Shop assistant">
      <header className="chat-head">
        <div className="modes" role="group" aria-label="Mode">
          <button type="button" aria-pressed={mode === "shop"} onClick={() => setMode("shop")} disabled={busy}>
            Shop assistant
          </button>
          <button type="button" aria-pressed={mode === "triage"} onClick={() => setMode("triage")} disabled={busy}>
            Triage
          </button>
        </div>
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
        {messages.length === 0 && <p className="empty">{COPY[mode].empty}</p>}
        {messages.map((m, i) => (
          <div key={i} className={`msg ${m.role}`}>
            {m.triage ? (
              <TriageCard triage={m.triage} />
            ) : (
              <p>{m.content ? withBold(m.content) : busy && i === messages.length - 1 ? "…" : ""}</p>
            )}
            {m.dropped ? <p className="label">{m.dropped} older messages left out to fit</p> : null}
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
        <textarea
          value={input}
          onChange={(e) => setInput(e.target.value)}
          onKeyDown={onKeyDown}
          placeholder={COPY[mode].placeholder}
          rows={mode === "triage" ? 4 : 1}
          maxLength={4000}
          aria-label={mode === "triage" ? "Customer message" : "Your question"}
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
