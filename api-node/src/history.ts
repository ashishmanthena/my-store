// Long chats: every message is sent again on every request, so a long chat
// gets slower, costs more, and can overflow the model's context window.
// Keep the newest messages that fit the budget and drop the oldest ones.
// (The system prompt is added separately, so it is never dropped.)

type ChatMessage = { role: "user" | "assistant"; content: string };

// About 4 characters per token in English, so 16,000 characters ≈ 4,000 tokens of history.
const HISTORY_BUDGET_CHARS = 16_000;

export function trimHistory(messages: ChatMessage[]): { kept: ChatMessage[]; dropped: number } {
  const kept: ChatMessage[] = [];
  let used = 0;
  // Walk backwards from the newest message. The newest one is always kept.
  for (let i = messages.length - 1; i >= 0; i--) {
    used += messages[i].content.length;
    if (kept.length > 0 && used > HISTORY_BUDGET_CHARS) break;
    kept.unshift(messages[i]);
  }
  // A conversation should start with the shopper, not with a reply to something we dropped.
  while (kept.length > 1 && kept[0].role === "assistant") kept.shift();
  return { kept, dropped: messages.length - kept.length };
}
