import test from "node:test";
import assert from "node:assert/strict";
import {
  readRecentChoices,
  rememberRecentChoices,
  recentActivityEnd,
} from "../src/services/recentChoices.ts";
import { newTextBox, validTextBoxes } from "../src/textDecorations.ts";

const original = Object.getOwnPropertyDescriptor(globalThis, "localStorage");
const values = new Map();
const storage = {
  getItem: (key) => values.get(key) ?? null,
  setItem: (key, value) => values.set(key, value),
};
test.beforeEach(() => {
  values.clear();
  Object.defineProperty(globalThis, "localStorage", {
    configurable: true,
    value: storage,
  });
});
test.after(() => {
  if (original) Object.defineProperty(globalThis, "localStorage", original);
  else delete globalThis.localStorage;
});

test("absent or malformed recent choices use valid defaults without changing saved data", () => {
  const fallback = readRecentChoices(null);
  assert.equal(fallback.activityDuration, 60);
  assert.equal(fallback.textFont, "Caveat");
  for (const raw of [
    "invalid-json",
    "null",
    "[]",
    '{"activityDuration":-10,"activityColor":"url(secret)","textFont":"unavailable"}',
  ]) {
    values.set("mochiplan-recent-choices", raw);
    assert.deepEqual(readRecentChoices(null), fallback);
  }
  values.set(
    "mochiplan-recent-choices",
    '{"activityDuration":90,"activityColor":"invalid","textFont":"Georgia"}',
  );
  assert.deepEqual(readRecentChoices(null), {
    ...fallback,
    activityDuration: 90,
    textFont: "Georgia",
  });
});

test("partial choices retain other recent settings and ignore invalid new values", () => {
  rememberRecentChoices(
    { activityDuration: 90, activityColor: "#ABCDEF" },
    null,
  );
  rememberRecentChoices({ textFont: "Georgia" }, null);
  rememberRecentChoices(
    { activityDuration: 40, activityColor: "pink", textFont: "unknown" },
    null,
  );
  assert.deepEqual(readRecentChoices(null), {
    activityDuration: 90,
    activityColor: "#abcdef",
    textFont: "Georgia",
  });
  assert.equal(
    validTextBoxes([
      newTextBox("remembered", readRecentChoices(null).textFont),
    ]),
    true,
  );
  assert.equal(newTextBox("legacy").font, "Caveat");
});

test("device-only and account profiles keep separate recent choices", () => {
  rememberRecentChoices(
    { activityDuration: 90, activityColor: "#123456", textFont: "Georgia" },
    null,
  );
  rememberRecentChoices(
    { activityDuration: 120, textFont: "Nunito" },
    "student",
  );
  assert.equal(readRecentChoices(null).activityDuration, 90);
  assert.equal(readRecentChoices(null).textFont, "Georgia");
  assert.equal(readRecentChoices("student").activityDuration, 120);
  assert.equal(readRecentChoices("student").textFont, "Nunito");
  assert.equal(readRecentChoices("another-account").activityDuration, 60);
  assert.ok(values.has("mochiplan-recent-choices:student"));
});

test("unavailable browser storage cannot block adding activities or text", () => {
  Object.defineProperty(globalThis, "localStorage", {
    configurable: true,
    get() {
      throw Error("Storage denied");
    },
  });
  assert.doesNotThrow(() =>
    rememberRecentChoices({ activityDuration: 90 }, "student"),
  );
  assert.equal(readRecentChoices("student").activityDuration, 60);
  assert.equal(
    validTextBoxes([newTextBox("note", readRecentChoices("student").textFont)]),
    true,
  );
});

test("remembered duration uses the chosen start and shortens late slots to a valid quarter-hour", () => {
  assert.equal(recentActivityEnd(9 * 60, 90), 10 * 60 + 30);
  assert.equal(recentActivityEnd(13 * 60, 120), 15 * 60);
  assert.equal(recentActivityEnd(23 * 60, 120), 23 * 60 + 45);
  assert.equal(recentActivityEnd(0, 1425), 1425);
});
