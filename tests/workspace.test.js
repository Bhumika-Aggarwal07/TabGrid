import test from "node:test";
import assert from "node:assert/strict";
import HashMap from "../src/dsa/HashMap.js";
import WorkspaceManager from "../src/js/workspace.js";
import TabManager from "../src/js/tab-manager.js";

function createIdFactory() {
  let count = 0;
  return (prefix) => {
    count += 1;
    return `${prefix}-${count}`;
  };
}

function createManagers() {
  const workspaces = new WorkspaceManager({ idFactory: createIdFactory() });
  const tabs = new TabManager(workspaces, { idFactory: createIdFactory() });
  return { workspaces, tabs };
}

test("creates and retrieves workspaces through the custom HashMap", () => {
  const { workspaces } = createManagers();
  const workspace = workspaces.createWorkspace("Design Studio");

  assert.ok(workspaces.workspacesById instanceof HashMap);
  assert.equal(workspaces.getWorkspace(workspace.id), workspace);
  assert.equal(workspaces.size(), 1);
  assert.deepEqual(workspace.tabs, []);
  assert.match(workspace.createdAt, /^\d{4}-\d{2}-\d{2}T/);
});

test("switches between workspaces", () => {
  const { workspaces } = createManagers();
  const first = workspaces.createWorkspace("Research");
  const second = workspaces.createWorkspace("Reading");

  assert.equal(workspaces.setActiveWorkspace(second.id), true);
  assert.equal(workspaces.getActiveWorkspace(), second);
  assert.equal(workspaces.setActiveWorkspace("missing"), false);
  assert.equal(workspaces.getActiveWorkspace(), second);
  assert.equal(first.name, "Research");
});

test("renames and deletes workspaces", () => {
  const { workspaces } = createManagers();
  const first = workspaces.createWorkspace("Old name");
  const second = workspaces.createWorkspace("Keep me");

  assert.equal(workspaces.renameWorkspace(first.id, "New name").name, "New name");
  assert.deepEqual(workspaces.deleteWorkspace(second.id), { deleted: true, workspace: second });
  assert.equal(workspaces.getWorkspace(second.id), undefined);
  assert.equal(workspaces.size(), 1);
});

test("requires explicit confirmation before deleting the active workspace with tabs", () => {
  const { workspaces, tabs } = createManagers();
  const workspace = workspaces.createWorkspace("Project");
  tabs.addTab({ title: "Home", url: "https://example.com" });

  assert.deepEqual(workspaces.deleteWorkspace(workspace.id), {
    deleted: false,
    reason: "active-workspace-has-tabs",
    requiresConfirmation: true
  });
  assert.equal(workspaces.size(), 1);
  assert.equal(workspaces.deleteWorkspace(workspace.id, { confirmActiveWithTabs: true }).deleted, true);
});

test("associates tabs only with the active workspace and switches tabs", () => {
  const { workspaces, tabs } = createManagers();
  const first = workspaces.createWorkspace("First");
  const firstTab = tabs.addTab({ title: "Example", url: "https://example.com" });
  const secondTab = tabs.addTab({ title: "OpenAI", url: "https://openai.com" });
  const second = workspaces.createWorkspace("Second");

  workspaces.setActiveWorkspace(second.id);
  const secondWorkspaceTab = tabs.addTab({ title: "MDN", url: "https://developer.mozilla.org" });

  assert.deepEqual(first.tabs.map((tab) => tab.id), [firstTab.id, secondTab.id]);
  assert.deepEqual(second.tabs.map((tab) => tab.id), [secondWorkspaceTab.id]);

  workspaces.setActiveWorkspace(first.id);
  assert.equal(tabs.switchTab(firstTab.id), true);
  assert.equal(tabs.getActiveTab().id, firstTab.id);
  assert.equal(tabs.switchTab(secondWorkspaceTab.id), false);
});

test("closes tabs and selects a remaining tab when the active tab closes", () => {
  const { workspaces, tabs } = createManagers();
  workspaces.createWorkspace("Tabs");
  const first = tabs.addTab({ title: "First", url: "https://first.example" });
  const second = tabs.addTab({ title: "Second", url: "https://second.example" });

  assert.equal(tabs.closeTab(second.id), second);
  assert.equal(tabs.getActiveTab().id, first.id);
  assert.equal(tabs.closeTab("missing"), undefined);
  assert.deepEqual(tabs.getTabs(), [first]);
});

test("rejects invalid or unsafe tab URLs", () => {
  const { workspaces, tabs } = createManagers();
  workspaces.createWorkspace("Safe browsing");

  assert.throws(() => tabs.addTab({ title: "Bad", url: "not-a-url" }), /valid http/);
  assert.throws(() => tabs.addTab({ title: "Unsafe", url: "javascript:alert(1)" }), /Only http/);
  assert.equal(tabs.getTabs().length, 0);
});
