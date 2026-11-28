import test from "node:test";
import assert from "node:assert/strict";
import HashMap from "../src/dsa/HashMap.js";
import DuplicateDetector, { normalizeUrl } from "../src/js/duplicate-detector.js";
import WorkspaceManager from "../src/js/workspace.js";
import TabManager from "../src/js/tab-manager.js";

function createIdFactory() {
  let count = 0;
  return (prefix) => `${prefix}-${++count}`;
}

function createManagers() {
  const workspaces = new WorkspaceManager({ idFactory: createIdFactory() });
  const detector = new DuplicateDetector();
  const tabs = new TabManager(workspaces, { idFactory: createIdFactory(), duplicateDetector: detector });
  return { workspaces, tabs, detector };
}

test("normalizes exact duplicate URLs and lowercase hostnames", () => {
  assert.equal(normalizeUrl("https://EXAMPLE.com"), "https://example.com/");
  assert.equal(normalizeUrl("https://example.com/"), "https://example.com/");
  assert.equal(normalizeUrl("http://example.com:80"), "http://example.com/");
  assert.equal(normalizeUrl("https://example.com:443"), "https://example.com/");
});

test("treats a trailing slash as equivalent on non-root paths", () => {
  assert.equal(normalizeUrl("https://example.com/guide"), normalizeUrl("https://example.com/guide/"));
});

test("keeps different paths, query parameters, and fragments distinct", () => {
  assert.notEqual(normalizeUrl("https://example.com/apple"), normalizeUrl("https://example.com/mango"));
  assert.notEqual(normalizeUrl("https://example.com/page?id=1"), normalizeUrl("https://example.com/page?id=2"));
  assert.notEqual(normalizeUrl("https://example.com/page#intro"), normalizeUrl("https://example.com/page#summary"));
});

test("handles invalid URLs safely", () => {
  assert.equal(normalizeUrl("not a URL"), null);
  assert.equal(normalizeUrl("javascript:alert(1)"), null);
  assert.equal(normalizeUrl(""), null);
});

test("uses the custom HashMap to find duplicates across workspaces", () => {
  const { workspaces, tabs, detector } = createManagers();
  const first = workspaces.createWorkspace("Design");
  tabs.addTab({ title: "Example", url: "https://EXAMPLE.com" });
  const second = workspaces.createWorkspace("Reading");
  workspaces.setActiveWorkspace(second.id);

  assert.ok(detector.urlIndex instanceof HashMap);
  const matches = tabs.getDuplicateMatches("https://example.com/");
  assert.equal(matches.length, 1);
  assert.deepEqual(matches[0], {
    normalizedUrl: "https://example.com/",
    workspaceId: first.id,
    workspaceName: "Design",
    tabId: first.tabs[0].id,
    tabTitle: "Example",
    url: "https://example.com/"
  });
});

test("performs duplicate lookups from the incrementally maintained index", () => {
  class CountingDetector extends DuplicateDetector {
    constructor() {
      super();
      this.rebuildCalls = 0;
    }

    rebuild(workspaces) {
      this.rebuildCalls += 1;
      super.rebuild(workspaces);
    }
  }

  const workspaces = new WorkspaceManager({ idFactory: createIdFactory() });
  const detector = new CountingDetector();
  const tabs = new TabManager(workspaces, { idFactory: createIdFactory(), duplicateDetector: detector });
  workspaces.createWorkspace("Project");
  const tab = tabs.addTab({ title: "Docs", url: "https://example.com/docs" });

  assert.equal(detector.rebuildCalls, 1);
  assert.equal(tabs.getDuplicateMatches(tab.url).length, 1);
  assert.equal(tabs.getDuplicateMatches(tab.url).length, 1);
  assert.equal(detector.rebuildCalls, 1);
});

test("indexes new tabs and removes entries when a tab closes", () => {
  const { workspaces, tabs } = createManagers();
  workspaces.createWorkspace("Project");
  const tab = tabs.addTab({ title: "Docs", url: "https://example.com/docs" });

  assert.equal(tabs.getDuplicateMatches("https://example.com/docs").length, 1);
  tabs.closeTab(tab.id);
  assert.deepEqual(tabs.getDuplicateMatches("https://example.com/docs"), []);
});

test("updates the index when a tab URL changes", () => {
  const { workspaces, tabs } = createManagers();
  workspaces.createWorkspace("Project");
  const tab = tabs.addTab({ title: "Docs", url: "https://example.com/old" });

  tabs.updateTabUrl(tab.id, "https://example.com/new");

  assert.deepEqual(tabs.getDuplicateMatches("https://example.com/old"), []);
  assert.equal(tabs.getDuplicateMatches("https://example.com/new").length, 1);
});

test("allows multiple copies after the caller chooses Open Anyway", () => {
  const { workspaces, tabs, detector } = createManagers();
  workspaces.createWorkspace("Research");
  tabs.addTab({ title: "First copy", url: "https://example.com/article" });

  assert.equal(tabs.getDuplicateMatches("https://example.com/article").length, 1);
  tabs.addTab({ title: "Second copy", url: "https://EXAMPLE.com/article/" });

  assert.equal(tabs.getDuplicateMatches("https://example.com/article").length, 2);
  assert.equal(detector.countDuplicateTabs(), 1);
});

test("removes every workspace tab from the index after workspace deletion", () => {
  const { workspaces, tabs } = createManagers();
  const workspace = workspaces.createWorkspace("Temporary");
  tabs.addTab({ title: "Temporary page", url: "https://example.com/temporary" });

  tabs.deleteWorkspace(workspace.id, { confirmActiveWithTabs: true });

  assert.deepEqual(tabs.getDuplicateMatches("https://example.com/temporary"), []);
});
