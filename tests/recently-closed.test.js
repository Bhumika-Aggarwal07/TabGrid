import test from "node:test";
import assert from "node:assert/strict";
import Stack from "../src/dsa/Stack.js";
import WorkspaceManager from "../src/js/workspace.js";
import TabManager from "../src/js/tab-manager.js";

function createIdFactory() {
  let count = 0;
  return (prefix) => `${prefix}-${++count}`;
}

function createManagers() {
  const workspaces = new WorkspaceManager({ idFactory: createIdFactory() });
  const tabs = new TabManager(workspaces, { idFactory: createIdFactory() });
  return { workspaces, tabs };
}

test("closing a tab stores its complete snapshot in the custom Stack", () => {
  const { workspaces, tabs } = createManagers();
  const workspace = workspaces.createWorkspace("Project");
  const tab = tabs.addTab({ title: "Project docs", url: "https://example.com/docs" });

  tabs.closeTab(tab.id);

  assert.ok(tabs.recentlyClosedManager.history instanceof Stack);
  assert.equal(workspace.tabs.length, 0);
  assert.equal(tabs.getRecentlyClosedCount(), 1);
  assert.deepEqual(tabs.getRecentlyClosedTabs()[0].tab, tab);
  assert.equal(tabs.getRecentlyClosedTabs()[0].originalWorkspaceId, workspace.id);
  assert.equal(tabs.getRecentlyClosedTabs()[0].originalWorkspaceName, "Project");
  assert.match(tabs.getRecentlyClosedTabs()[0].closedAt, /^\d{4}-\d{2}-\d{2}T/);
  assert.deepEqual(tabs.getDuplicateMatches(tab.url), []);
});

test("recently closed history follows LIFO order", () => {
  const { workspaces, tabs } = createManagers();
  workspaces.createWorkspace("Project");
  const first = tabs.addTab({ title: "First", url: "https://example.com/first" });
  const second = tabs.addTab({ title: "Second", url: "https://example.com/second" });

  tabs.closeTab(first.id);
  tabs.closeTab(second.id);

  assert.deepEqual(tabs.getRecentlyClosedTabs().map((entry) => entry.tab.id), [second.id, first.id]);
});

test("restores the latest tab to its original workspace and reindexes it", () => {
  const { workspaces, tabs } = createManagers();
  const workspace = workspaces.createWorkspace("Project");
  const tab = tabs.addTab({ title: "Docs", url: "https://example.com/docs" });
  tabs.closeTab(tab.id);

  const result = tabs.restoreRecentlyClosedTab();

  assert.equal(result.restored, true);
  assert.equal(result.restoredToOriginalWorkspace, true);
  assert.deepEqual(workspace.tabs, [tab]);
  assert.equal(tabs.getRecentlyClosedCount(), 0);
  assert.equal(tabs.getDuplicateMatches(tab.url).length, 1);
});

test("restores to the active workspace when the original workspace no longer exists", () => {
  const { workspaces, tabs } = createManagers();
  const originalWorkspace = workspaces.createWorkspace("Original");
  const tab = tabs.addTab({ title: "Saved page", url: "https://example.com/saved" });
  tabs.closeTab(tab.id);
  const fallbackWorkspace = workspaces.createWorkspace("Fallback");

  workspaces.deleteWorkspace(originalWorkspace.id);
  workspaces.setActiveWorkspace(fallbackWorkspace.id);
  const result = tabs.restoreRecentlyClosedTab();

  assert.equal(result.restored, true);
  assert.equal(result.restoredToOriginalWorkspace, false);
  assert.deepEqual(fallbackWorkspace.tabs, [tab]);
});

test("restores an individual non-latest tab without disturbing the other Stack entries", () => {
  const { workspaces, tabs } = createManagers();
  workspaces.createWorkspace("Project");
  const first = tabs.addTab({ title: "First", url: "https://example.com/first" });
  const second = tabs.addTab({ title: "Second", url: "https://example.com/second" });
  tabs.closeTab(first.id);
  tabs.closeTab(second.id);

  const result = tabs.restoreRecentlyClosedTab(first.id);

  assert.equal(result.restored, true);
  assert.deepEqual(tabs.getRecentlyClosedTabs().map((entry) => entry.tab.id), [second.id]);
});

test("requires the duplicate decision before restoring an already open URL", () => {
  const { workspaces, tabs } = createManagers();
  workspaces.createWorkspace("Project");
  const original = tabs.addTab({ title: "Original", url: "https://example.com/page" });
  tabs.closeTab(original.id);
  tabs.addTab({ title: "Replacement", url: "https://example.com/page" });

  const warning = tabs.restoreRecentlyClosedTab();
  assert.equal(warning.requiresDuplicateDecision, true);
  assert.equal(tabs.getRecentlyClosedCount(), 1);

  const result = tabs.restoreRecentlyClosedTab(undefined, { allowDuplicate: true });
  assert.equal(result.restored, true);
  assert.equal(tabs.getRecentlyClosedCount(), 0);
  assert.equal(tabs.getDuplicateMatches("https://example.com/page").length, 2);
});

test("clears history and handles empty Stack restores safely", () => {
  const { workspaces, tabs } = createManagers();
  workspaces.createWorkspace("Project");
  const tab = tabs.addTab({ title: "One", url: "https://example.com/one" });
  tabs.closeTab(tab.id);

  tabs.clearRecentlyClosedTabs();

  assert.equal(tabs.getRecentlyClosedCount(), 0);
  assert.equal(tabs.recentlyClosedManager.isEmpty(), true);
  assert.deepEqual(tabs.restoreRecentlyClosedTab(), { restored: false, reason: "not-found" });
});
