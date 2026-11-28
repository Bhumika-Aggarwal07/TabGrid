import test from "node:test";
import assert from "node:assert/strict";
import HashMap from "../src/dsa/HashMap.js";

test("inserts and retrieves a value", () => {
  const map = new HashMap();

  map.set("workspace:design", "Design Studio");

  assert.equal(map.get("workspace:design"), "Design Studio");
  assert.equal(map.has("workspace:design"), true);
});

test("updates an existing key without increasing the size", () => {
  const map = new HashMap();

  map.set("tab-count", 8);
  map.set("tab-count", 9);

  assert.equal(map.get("tab-count"), 9);
  assert.equal(map.size(), 1);
});

test("deletes a stored key-value pair", () => {
  const map = new HashMap();

  map.set("session:friday", ["https://example.com"]);

  assert.equal(map.delete("session:friday"), true);
  assert.equal(map.has("session:friday"), false);
  assert.equal(map.get("session:friday"), undefined);
  assert.equal(map.size(), 0);
  assert.equal(map.delete("session:friday"), false);
});

test("keeps colliding keys separate through chaining", () => {
  // One bucket guarantees that every key collides.
  const map = new HashMap(1);

  map.set("first-url", "https://first.example");
  map.set("second-url", "https://second.example");
  map.set("third-url", "https://third.example");

  assert.equal(map.get("first-url"), "https://first.example");
  assert.equal(map.get("second-url"), "https://second.example");
  assert.equal(map.get("third-url"), "https://third.example");

  map.delete("second-url");

  assert.equal(map.get("first-url"), "https://first.example");
  assert.equal(map.get("second-url"), undefined);
  assert.equal(map.get("third-url"), "https://third.example");
});

test("reports missing keys without changing the map", () => {
  const map = new HashMap();
  map.set("saved", true);

  assert.equal(map.get("missing"), undefined);
  assert.equal(map.has("missing"), false);
  assert.equal(map.delete("missing"), false);
  assert.equal(map.size(), 1);
});

test("tracks size across multiple inserts, updates, and deletions", () => {
  const map = new HashMap();

  map.set("a", 1);
  map.set("b", 2);
  map.set("c", 3);
  map.set("b", 20);
  map.delete("a");

  assert.equal(map.size(), 2);
});

test("returns every key and value from multiple entries", () => {
  const map = new HashMap(2);

  map.set("research", 4);
  map.set("design", 8);
  map.set("reading", 11);

  assert.deepEqual(map.keys().sort(), ["design", "reading", "research"]);
  assert.deepEqual(map.values().sort((first, second) => first - second), [4, 8, 11]);
});

test("handles an empty HashMap", () => {
  const map = new HashMap();

  assert.equal(map.size(), 0);
  assert.equal(map.get("anything"), undefined);
  assert.equal(map.has("anything"), false);
  assert.equal(map.delete("anything"), false);
  assert.deepEqual(map.keys(), []);
  assert.deepEqual(map.values(), []);
});
