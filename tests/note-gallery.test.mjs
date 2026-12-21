import test from "node:test";
import assert from "node:assert/strict";
import { NOTE_GALLERY } from "../js/note-gallery.js";
import { NOTE_MAP } from "../js/sketches.js";

test("the gallery has one entry per drawing, covering every mapped note once", () => {
  const keys = new Set(Object.values(NOTE_MAP));
  assert.equal(NOTE_GALLERY.length, keys.size);
  const covered = NOTE_GALLERY.flatMap(n => n.notes);
  assert.deepEqual([...covered].sort(), Object.keys(NOTE_MAP).sort());
});

test("every drawing has a readable label and no em dashes", () => {
  for (const n of NOTE_GALLERY) {
    assert.ok(n.label && n.label !== n.key || /^[A-Z]/.test(n.label), `label for ${n.key}`);
    assert.ok(!n.label.includes("—"));
  }
});

test("only impression-style notes are called accords", () => {
  assert.deepEqual(NOTE_GALLERY.filter(n => n.accord).map(n => n.key).sort(), ["amber", "leather", "musk", "sea"]);
});
