import test from "node:test";
import assert from "node:assert/strict";
import HashMap from "../src/dsa/HashMap.js";
import Stack from "../src/dsa/Stack.js";
import HashMapVisualizer from "../src/js/hashmap-visualizer.js";
import StackVisualizer from "../src/js/stack-visualizer.js";
import WorkspaceManager from "../src/js/workspace.js";
import TabManager from "../src/js/tab-manager.js";
import { normalizeUrl } from "../src/js/duplicate-detector.js";

function createIdFactory() {
  let count = 0;
  return (prefix) => `${prefix}-${++count}`;
}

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

test("live application structures expose the duplicate index and recently closed Stack state", () => {
  const workspaces = new WorkspaceManager({ idFactory: createIdFactory() });
  const tabs = new TabManager(workspaces, { idFactory: createIdFactory() });
  const study = workspaces.createWorkspace("Study");
  const google = tabs.addTab({ title: "Google", url: "https://google.com" });
  const github = tabs.addTab({ title: "GitHub", url: "https://github.com" });
  const personal = workspaces.createWorkspace("Personal");
  workspaces.setActiveWorkspace(personal.id);
  const secondGoogle = tabs.addTab({ title: "Google again", url: "https://google.com/" });

  const normalizedGoogle = normalizeUrl(google.url);
  const googleBucket = tabs.duplicateDetector.urlIndex
    .getBucketSnapshot()
    .find((bucket) => bucket.entries.some((entry) => entry.key === normalizedGoogle));
  const googleEntry = googleBucket.entries.find((entry) => entry.key === normalizedGoogle);
  assert.equal(googleEntry.value.length, 2);
  assert.deepEqual(googleEntry.value.map((match) => match.workspace.name), ["Study", "Personal"]);

  workspaces.setActiveWorkspace(study.id);
  tabs.closeTab(github.id);
  workspaces.setActiveWorkspace(personal.id);
  tabs.closeTab(secondGoogle.id);
  assert.equal(tabs.recentlyClosedManager.peekLatest().tab.id, secondGoogle.id);
  assert.deepEqual(tabs.recentlyClosedManager.getEntries().map((entry) => entry.tab.id), [secondGoogle.id, github.id]);

  tabs.restoreRecentlyClosedTab(undefined, { allowDuplicate: true });
  assert.equal(tabs.recentlyClosedManager.peekLatest().tab.id, github.id);
  assert.equal(tabs.getDuplicateMatches(normalizedGoogle).length, 2);
});
