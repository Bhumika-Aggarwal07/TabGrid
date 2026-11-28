import test from "node:test";
import assert from "node:assert/strict";
import HashMap from "../src/dsa/HashMap.js";
import Stack from "../src/dsa/Stack.js";
import WorkspaceManager from "../src/js/workspace.js";
import TabManager from "../src/js/tab-manager.js";
import StorageManager, { STORAGE_KEY, STORAGE_VERSION } from "../src/js/storage-manager.js";

class MemoryStorage {
  constructor() {
    this.values = Object.create(null);
  }

  getItem(key) {
    return Object.prototype.hasOwnProperty.call(this.values, key) ? this.values[key] : null;
  }

  setItem(key, value) {
    this.values[key] = String(value);
  }

  removeItem(key) {
    delete this.values[key];
  }
}

function createIdFactory() {
  let count = 0;
  return (prefix) => `${prefix}-${++count}`;
}

function createState() {
  const workspaces = new WorkspaceManager({ idFactory: createIdFactory() });
  const tabs = new TabManager(workspaces, { idFactory: createIdFactory() });
  const first = workspaces.createWorkspace("Design");
  const firstTab = tabs.addTab({ title: "Design docs", url: "https://example.com/design" });
  const second = workspaces.createWorkspace("Reading");
  workspaces.setActiveWorkspace(second.id);
  const secondTab = tabs.addTab({ title: "Reading docs", url: "https://example.com/reading" });
  tabs.closeTab(secondTab.id);
  workspaces.setActiveWorkspace(first.id);
  return { workspaces, tabs, first, second, firstTab, secondTab };
}

test("saves plain workspace, tab, and recently closed data", () => {
  const storage = new MemoryStorage();
  const manager = new StorageManager(storage);
  const { workspaces, tabs } = createState();

  assert.equal(manager.save(workspaces, tabs).status, "saved");
  const savedState = JSON.parse(storage.getItem(STORAGE_KEY));

  assert.equal(savedState.version, STORAGE_VERSION);
  assert.equal(savedState.workspaces.length, 2);
  assert.equal(savedState.recentlyClosed.length, 1);
  assert.equal(savedState.workspaces[0].tabs[0].title, "Design docs");
});

test("restores workspace HashMap, tabs, active workspace, Stack history, and duplicate index", () => {
  const storage = new MemoryStorage();
  const manager = new StorageManager(storage);
  const original = createState();
  manager.save(original.workspaces, original.tabs);

  const restored = manager.restore();

  assert.equal(restored.status, "restored");
  assert.ok(restored.workspaceManager.workspacesById instanceof HashMap);
  assert.ok(restored.tabManager.recentlyClosedManager.history instanceof Stack);
  assert.equal(restored.workspaceManager.activeWorkspaceId, original.first.id);
  assert.equal(restored.workspaceManager.getWorkspace(original.first.id).tabs[0].title, "Design docs");
  assert.equal(restored.tabManager.getRecentlyClosedTabs()[0].tab.id, original.secondTab.id);
  assert.equal(restored.tabManager.getDuplicateMatches("https://example.com/design").length, 1);
});

test("returns missing when no saved data exists", () => {
  assert.deepEqual(new StorageManager(new MemoryStorage()).restore(), { status: "missing" });
});

test("handles corrupted JSON without deleting recoverable stored data", () => {
  const storage = new MemoryStorage();
  storage.setItem(STORAGE_KEY, "not valid json");

  assert.equal(new StorageManager(storage).restore().status, "corrupted");
  assert.equal(storage.getItem(STORAGE_KEY), "not valid json");
});

test("handles incompatible storage versions safely", () => {
  const storage = new MemoryStorage();
  storage.setItem(STORAGE_KEY, JSON.stringify({ version: 999, workspaces: [], recentlyClosed: [], activeWorkspaceId: null }));

  assert.equal(new StorageManager(storage).restore().status, "incompatible");
});

test("recovers valid records while discarding incomplete workspaces and repairing an invalid active workspace reference", () => {
  const invalidStorage = new MemoryStorage();
  invalidStorage.setItem(STORAGE_KEY, JSON.stringify({
    version: STORAGE_VERSION,
    workspaces: [
      { name: "Missing ID", createdAt: "2026-01-01T00:00:00.000Z", activeTabId: null, tabs: [] },
      { id: "valid-workspace", name: "Recovered", createdAt: "2026-01-01T00:00:00.000Z", activeTabId: null, tabs: [] }
    ],
    recentlyClosed: [],
    activeWorkspaceId: "does-not-exist"
  }));
  const recovered = new StorageManager(invalidStorage).restore();
  assert.equal(recovered.status, "restored");
  assert.equal(recovered.workspaceManager.size(), 1);
  assert.equal(recovered.workspaceManager.activeWorkspaceId, "valid-workspace");
  assert.equal(recovered.recovery.discardedWorkspaces, 1);

  const storage = new MemoryStorage();
  const manager = new StorageManager(storage);
  const original = createState();
  manager.save(original.workspaces, original.tabs);
  const savedState = JSON.parse(storage.getItem(STORAGE_KEY));
  savedState.activeWorkspaceId = "does-not-exist";
  storage.setItem(STORAGE_KEY, JSON.stringify(savedState));

  const restored = manager.restore();
  assert.equal(restored.status, "restored");
  assert.equal(restored.workspaceManager.activeWorkspaceId, original.first.id);
});

test("restores valid HTTP and HTTPS tabs while rejecting unsafe and malformed URLs", () => {
  const storage = new MemoryStorage();
  storage.setItem(STORAGE_KEY, JSON.stringify({
    version: STORAGE_VERSION,
    activeWorkspaceId: "workspace-1",
    workspaces: [{
      id: "workspace-1",
      name: "Safe tabs",
      createdAt: "2026-01-01T00:00:00.000Z",
      activeTabId: "tab-http",
      tabs: [
        { id: "tab-http", title: "HTTP", url: "http://example.com", createdAt: "2026-01-01T00:00:00.000Z" },
        { id: "tab-https", title: "HTTPS", url: "https://example.com/docs", createdAt: "2026-01-01T00:00:00.000Z" },
        { id: "tab-script", title: "Script", url: "javascript:alert(1)", createdAt: "2026-01-01T00:00:00.000Z" },
        { id: "tab-data", title: "Data", url: "data:text/plain,unsafe", createdAt: "2026-01-01T00:00:00.000Z" },
        { id: "tab-invalid", title: "Invalid", url: "not-a-url", createdAt: "2026-01-01T00:00:00.000Z" }
      ]
    }],
    recentlyClosed: []
  }));

  const restored = new StorageManager(storage).restore();
  const tabs = restored.workspaceManager.getActiveWorkspace().tabs;
  assert.equal(restored.status, "restored");
  assert.deepEqual(tabs.map((tab) => tab.id), ["tab-http", "tab-https"]);
  assert.equal(tabs[0].url, "http://example.com/");
  assert.equal(restored.recovery.discardedTabs, 3);
});

test("discards invalid tab records and malformed recently closed entries without losing valid state", () => {
  const storage = new MemoryStorage();
  storage.setItem(STORAGE_KEY, JSON.stringify({
    version: STORAGE_VERSION,
    activeWorkspaceId: "workspace-1",
    workspaces: [{
      id: "workspace-1",
      name: "Project",
      createdAt: "2026-01-01T00:00:00.000Z",
      activeTabId: "missing-tab",
      tabs: [
        { id: "tab-valid", title: "Valid", url: "https://example.com", createdAt: "2026-01-01T00:00:00.000Z" },
        { id: "", title: "Missing ID", url: "https://example.com/missing", createdAt: "2026-01-01T00:00:00.000Z" },
        { id: "tab-invalid-date", title: "Bad date", url: "https://example.com/date", createdAt: "not-a-date" }
      ]
    }],
    recentlyClosed: [
      { tab: { id: "tab-closed", title: "Closed", url: "https://example.com/closed", createdAt: "2026-01-01T00:00:00.000Z" }, originalWorkspaceId: "workspace-1", originalWorkspaceName: "Project", closedAt: "2026-01-02T00:00:00.000Z" },
      { tab: { id: "tab-invalid-closed", title: "Closed", url: "file:///private", createdAt: "2026-01-01T00:00:00.000Z" }, originalWorkspaceId: "workspace-1", originalWorkspaceName: "Project", closedAt: "2026-01-02T00:00:00.000Z" }
    ]
  }));

  const restored = new StorageManager(storage).restore();
  const workspace = restored.workspaceManager.getActiveWorkspace();
  assert.equal(workspace.tabs.length, 1);
  assert.equal(workspace.activeTabId, null);
  assert.equal(restored.tabManager.getRecentlyClosedCount(), 1);
  assert.equal(restored.recovery.discardedTabs, 2);
  assert.equal(restored.recovery.discardedRecentlyClosed, 1);
});

test("handles unavailable storage and storage write errors", () => {
  const { workspaces, tabs } = createState();
  assert.equal(new StorageManager(null).save(workspaces, tabs).status, "unavailable");

  const failingStorage = {
    getItem() {
      throw new Error("blocked");
    },
    setItem() {
      throw new Error("quota exceeded");
    },
    removeItem() {
      throw new Error("blocked");
    }
  };
  const manager = new StorageManager(failingStorage);
  assert.equal(manager.save(workspaces, tabs).status, "error");
  assert.equal(manager.restore().status, "error");
  assert.equal(manager.clear().status, "error");
});
