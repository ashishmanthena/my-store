// Run with: npm test
import assert from "node:assert/strict";
import { test } from "node:test";
import { readTriage } from "./triage.ts";

const good = { type: "order", urgency: "high", issue: "The order is late.", reply: "Sorry! The team will check." };

test("accepts a correct form", () => {
  assert.deepEqual(readTriage(JSON.stringify(good)), good);
});

test("accepts a form wrapped in a json block", () => {
  assert.deepEqual(readTriage("```json\n" + JSON.stringify(good) + "\n```"), good);
});

test("refuses plain text", () => {
  assert.equal(readTriage("Type: order"), "The answer is not JSON.");
});

test("refuses a type that isn't on the list", () => {
  assert.equal(readTriage(JSON.stringify({ ...good, type: "banana" })), "Unknown type.");
});

test("refuses an urgency that isn't on the list", () => {
  assert.equal(readTriage(JSON.stringify({ ...good, urgency: "super urgent" })), "Unknown urgency.");
});

test("refuses an empty reply", () => {
  assert.equal(readTriage(JSON.stringify({ ...good, reply: " " })), "The reply is missing.");
});

test("leaves extra fields behind", () => {
  assert.deepEqual(readTriage(JSON.stringify({ ...good, discount: "50%" })), good);
});
