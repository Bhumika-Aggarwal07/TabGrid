import DuplicateDetector from "./duplicate-detector.js";
import RecentlyClosedManager from "./recently-closed.js";

let generatedIdCount = 0;

function createId(prefix) {
  if (globalThis.crypto?.randomUUID) {
    return `${prefix}-${globalThis.crypto.randomUUID()}`;
  }

  generatedIdCount += 1;
  return `${prefix}-${Date.now().toString(36)}-${generatedIdCount}`;
}

/**
 * Validates URLs for simulated browser tabs. Only normal web URLs are allowed
 * so that TabFlow never opens javascript:, data:, or other unsafe protocols.
 */
export function normalizeTabUrl(value) {
  if (typeof value !== "string" || !value.trim()) {
    throw new TypeError("A tab URL is required.");
  }

  let parsedUrl;
  try {
    parsedUrl = new URL(value.trim());
  } catch {
    throw new TypeError("Enter a valid http:// or https:// URL.");
  }

  if (parsedUrl.protocol !== "http:" && parsedUrl.protocol !== "https:") {
    throw new TypeError("Only http:// and https:// URLs are supported.");
  }

  return parsedUrl.href;
}

/**
 * Manages tabs inside the workspace objects owned by WorkspaceManager.
 */
export class TabManager {
  constructor(workspaceManager, { idFactory = createId, duplicateDetector = new DuplicateDetector(), recentlyClosedManager = new RecentlyClosedManager() } = {}) {
    if (!workspaceManager) {
      throw new TypeError("A WorkspaceManager is required.");
    }

    this.workspaceManager = workspaceManager;
    this.idFactory = idFactory;
    this.duplicateDetector = duplicateDetector;
    this.recentlyClosedManager = recentlyClosedManager;
    // During construction, workspaces may already have been hydrated from
    // localStorage. Build the index once; normal operations update it in place.
    this.syncDuplicateIndex();
  }

  syncDuplicateIndex() {
    this.duplicateDetector.rebuild(this.workspaceManager.getAllWorkspaces());
  }

  getDuplicateMatches(url) {
    const validatedUrl = normalizeTabUrl(url);
    return this.duplicateDetector.findMatches(validatedUrl);
  }

  addTab({ title, url }) {
    const workspace = this.workspaceManager.getActiveWorkspace();
    if (!workspace) {
      throw new Error("Select or create a workspace before adding a tab.");
    }

    const normalizedUrl = normalizeTabUrl(url);
    const tab = {
      id: this.idFactory("tab"),
      title: typeof title === "string" && title.trim() ? title.trim() : new URL(normalizedUrl).hostname,
      url: normalizedUrl,
      createdAt: new Date().toISOString()
    };

    workspace.tabs.push(tab);
    workspace.activeTabId = tab.id;
    this.duplicateDetector.indexTab(workspace, tab);
    return tab;
  }

  getTabs() {
    const workspace = this.workspaceManager.getActiveWorkspace();
    return workspace ? [...workspace.tabs] : [];
  }

  getActiveTab() {
    const workspace = this.workspaceManager.getActiveWorkspace();
    if (!workspace || !workspace.activeTabId) {
      return undefined;
    }

    return workspace.tabs.find((tab) => tab.id === workspace.activeTabId);
  }

  switchTab(tabId) {
    const workspace = this.workspaceManager.getActiveWorkspace();
    if (!workspace || !workspace.tabs.some((tab) => tab.id === tabId)) {
      return false;
    }

    workspace.activeTabId = tabId;
    return true;
  }

  closeTab(tabId) {
    const workspace = this.workspaceManager.getActiveWorkspace();
    if (!workspace) {
      return undefined;
    }

    const tabIndex = workspace.tabs.findIndex((tab) => tab.id === tabId);
    if (tabIndex < 0) {
      return undefined;
    }

    const closedTab = workspace.tabs[tabIndex];
    this.recentlyClosedManager.recordClosedTab(workspace, closedTab);
    workspace.tabs.splice(tabIndex, 1);
    this.duplicateDetector.removeTab(workspace.id, closedTab.id, closedTab.url);
    if (workspace.activeTabId === tabId) {
      workspace.activeTabId = workspace.tabs[tabIndex - 1]?.id ?? workspace.tabs[0]?.id ?? null;
    }

    return closedTab;
  }

  removeWorkspaceTabs(workspace) {
    workspace.tabs.forEach((tab) => this.duplicateDetector.removeTab(workspace.id, tab.id, tab.url));
  }

  /**
   * Coordinates workspace deletion with duplicate-index cleanup. Keeping this
   * operation here means a successful deletion cannot leave its tab URLs in
   * the custom HashMap index.
   */
  deleteWorkspace(workspaceId, options) {
    const result = this.workspaceManager.deleteWorkspace(workspaceId, options);
    if (result.deleted) {
      this.removeWorkspaceTabs(result.workspace);
    }

    return result;
  }

  updateTabUrl(tabId, url) {
    const workspace = this.workspaceManager.getActiveWorkspace();
    if (!workspace) {
      return undefined;
    }

    const tab = workspace.tabs.find((candidate) => candidate.id === tabId);
    if (!tab) {
      return undefined;
    }

    const normalizedUrl = normalizeTabUrl(url);
    this.duplicateDetector.removeTab(workspace.id, tab.id, tab.url);
    tab.url = normalizedUrl;
    this.duplicateDetector.indexTab(workspace, tab);
    return tab;
  }

  getRecentlyClosedTabs() {
    return this.recentlyClosedManager.getEntries();
  }

  getRecentlyClosedCount() {
    return this.recentlyClosedManager.size();
  }

  clearRecentlyClosedTabs() {
    this.recentlyClosedManager.clear();
  }

  getRestorePreview(tabId) {
    const entry = tabId ? this.recentlyClosedManager.findEntry(tabId) : this.recentlyClosedManager.peekLatest();
    if (!entry) {
      return { restored: false, reason: "not-found" };
    }

    const originalWorkspace = this.workspaceManager.getWorkspace(entry.originalWorkspaceId);
    const targetWorkspace = originalWorkspace ?? this.workspaceManager.getActiveWorkspace();
    if (!targetWorkspace) {
      return { restored: false, reason: "no-workspace", entry };
    }

    return {
      restored: false,
      entry,
      targetWorkspace,
      restoredToOriginalWorkspace: Boolean(originalWorkspace),
      duplicateMatches: this.getDuplicateMatches(entry.tab.url)
    };
  }

  restoreRecentlyClosedTab(tabId, { allowDuplicate = false } = {}) {
    const preview = this.getRestorePreview(tabId);
    if (preview.reason || preview.restored) {
      return preview;
    }

    if (preview.duplicateMatches.length && !allowDuplicate) {
      return { ...preview, requiresDuplicateDecision: true };
    }

    const entry = tabId ? this.recentlyClosedManager.removeEntry(tabId) : this.recentlyClosedManager.removeLatest();
    if (!entry) {
      return { restored: false, reason: "not-found" };
    }

    const restoredTab = { ...entry.tab };
    preview.targetWorkspace.tabs.push(restoredTab);
    preview.targetWorkspace.activeTabId = restoredTab.id;
    this.workspaceManager.setActiveWorkspace(preview.targetWorkspace.id);
    this.duplicateDetector.indexTab(preview.targetWorkspace, restoredTab);

    return {
      restored: true,
      tab: restoredTab,
      workspace: preview.targetWorkspace,
      restoredToOriginalWorkspace: preview.restoredToOriginalWorkspace,
      entry
    };
  }
}

export default TabManager;
