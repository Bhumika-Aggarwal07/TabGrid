import test from "node:test";
import assert from "node:assert/strict";
import HashMap from "../src/dsa/HashMap.js";
import Stack from "../src/dsa/Stack.js";
import HashMapVisualizer from "../src/js/hashmap-visualizer.js";
import StackVisualizer from "../src/js/stack-visualizer.js";

test("HashMap visualizer inserts, searches, and deletes through the actual HashMap", () => {
  const visualizer = new HashMapVisualizer(4);
  const insert = visualizer.insert("tab-1", "Design docs");

  assert.ok(visualizer.hashMap instanceof HashMap);
  assert.equal(insert.action, "inserted");
  assert.equal(visualizer.hashMap.get("tab-1"), "Design docs");
  assert.equal(visualizer.search("tab-1").value, "Design docs");
  assert.equal(visualizer.delete("tab-1").action, "deleted");
  assert.equal(visualizer.hashMap.has("tab-1"), false);
});

test("HashMap visualizer reports actual collision chains and resets the real map", () => {
  const visualizer = new HashMapVisualizer(1);
  visualizer.insert("first", "A");
  const collision = visualizer.insert("second", "B");

  assert.equal(collision.collision, true);
  assert.equal(collision.state.buckets[0].entries.length, 2);
  assert.equal(visualizer.reset().state.size, 0);
  assert.equal(visualizer.hashMap.size(), 0);
});

test("Stack visualizer mutates the actual Stack and preserves peek semantics", () => {
  const visualizer = new StackVisualizer();
  visualizer.push("first");
  visualizer.push("second");

  assert.ok(visualizer.stack instanceof Stack);
  assert.equal(visualizer.peek().value, "second");
  assert.equal(visualizer.stack.size(), 2);
  assert.equal(visualizer.pop().value, "second");
  assert.equal(visualizer.stack.peek(), "first");
});

test("Stack visualizer handles empty operations and clears the real Stack", () => {
  const visualizer = new StackVisualizer();

  assert.equal(visualizer.pop().action, "empty");
  visualizer.push("tab");
  assert.equal(visualizer.reset().state.isEmpty, true);
  assert.equal(visualizer.stack.isEmpty(), true);
});
