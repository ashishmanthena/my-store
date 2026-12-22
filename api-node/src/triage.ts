// The triage form. The AI fills it in as JSON; this file checks it before we trust it.

export const TYPES = ["order", "refund", "product question", "complaint", "other"];
export const URGENCIES = ["high", "medium", "low"];

export type Triage = { type: string; urgency: string; issue: string; reply: string };

const isText = (value: unknown) => typeof value === "string" && value.trim() !== "";

// Gives back the checked form, or a sentence saying what is wrong with it.
export function readTriage(answer: string): Triage | string {
  // Models sometimes wrap JSON in a ```json block. Take the wrapping off.
  const json = answer.trim().replace(/^```(?:json)?\s*|\s*```$/g, "");

  let form;
  try {
    form = JSON.parse(json); // text in, object out
  } catch {
    return "The answer is not JSON.";
  }
  if (typeof form !== "object" || form === null) return "The answer is not a form.";

  if (!TYPES.includes(form.type)) return "Unknown type.";
  if (!URGENCIES.includes(form.urgency)) return "Unknown urgency.";

  if (!isText(form.issue)) return "The issue is missing.";
  if (!isText(form.reply)) return "The reply is missing.";

  // Copy only the four fields we know, so anything extra the AI added is left behind.
  return { type: form.type, urgency: form.urgency, issue: form.issue, reply: form.reply };
}
