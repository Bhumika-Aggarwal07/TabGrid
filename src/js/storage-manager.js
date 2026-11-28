import WorkspaceManager from "./workspace.js";
import TabManager, { normalizeTabUrl } from "./tab-manager.js";

export const STORAGE_KEY = "tabflow.app-state";
export const STORAGE_VERSION = 1;

function getDefaultStorage() {
  try {
    return globalThis.localStorage;
  } catch {
    return null;
  }
}

const MAX_IDENTIFIER_LENGTH = 200;
const MAX_TEXT_LENGTH = 500;

function isNonEmptyString(value, maximumLength = MAX_TEXT_LENGTH) {
  return typeof value === "string" && value.trim().length > 0 && value.length <= maximumLength;
}

function isValidIdentifier(value) {
  return isNonEmptyString(value, MAX_IDENTIFIER_LENGTH) && !/[\u0000-\u001F]/.test(value);
}

function isValidTimestamp(value) {
  return isNonEmptyString(value) && Number.isFinite(Date.parse(value));
}

function sanitizeTab(tab) {
  if (!tab || !isValidIdentifier(tab.id) || !isNonEmptyString(tab.title) || !isValidTimestamp(tab.createdAt)) {
    return null;
  }

  try {
    return {
      id: tab.id,
      title: tab.title.trim(),
      // This also permits only HTTP(S), matching normal tab creation.
      url: normalizeTabUrl(tab.url),
      createdAt: tab.createdAt
    };
  } catch {
    return null;
  }
}

function createRecoveryReport() {
  return {
    discardedWorkspaces: 0,
    discardedTabs: 0,
    discardedRecentlyClosed: 0,
    repairedActiveWorkspace: false,
    repairedActiveTabs: 0,
    hasChanges: false
  };
}

/**
 * Keeps every independently valid record from a version-compatible snapshot.
 * localStorage can be edited manually, so invalid records are discarded rather
 * than letting one bad tab prevent valid workspaces from being restored.
 */
function sanitizeState(state) {
  if (!state || typeof state !== "object" || !Array.isArray(state.workspaces)) {
    return null;
  }

  const recovery = createRecoveryReport();
  const workspaceIds = new Set();
  const tabIds = new Set();
  const workspaces = [];

  state.workspaces.forEach((workspace) => {
    if (!workspace || !isValidIdentifier(workspace.id) || workspaceIds.has(workspace.id) || !isNonEmptyString(workspace.name) || !isValidTimestamp(workspace.createdAt) || !Array.isArray(workspace.tabs)) {
      recovery.discardedWorkspaces += 1;
      recovery.hasChanges = true;
      return;
    }

    workspaceIds.add(workspace.id);
    const tabs = [];
    workspace.tabs.forEach((tab) => {
      const sanitizedTab = sanitizeTab(tab);
      if (!sanitizedTab || tabIds.has(sanitizedTab.id)) {
        recovery.discardedTabs += 1;
        recovery.hasChanges = true;
        return;
      }

      tabIds.add(sanitizedTab.id);
      tabs.push(sanitizedTab);
    });

    const activeTabId = isValidIdentifier(workspace.activeTabId) && tabs.some((tab) => tab.id === workspace.activeTabId)
      ? workspace.activeTabId
      : null;
    if (workspace.activeTabId !== activeTabId) {
      recovery.repairedActiveTabs += 1;
      recovery.hasChanges = true;
    }

    workspaces.push({
      id: workspace.id,
      name: workspace.name.trim(),
      createdAt: workspace.createdAt,
      activeTabId,
      tabs
    });
  });

  const recentlyClosed = [];
  if (!Array.isArray(state.recentlyClosed)) {
    recovery.hasChanges = true;
  } else {
    state.recentlyClosed.forEach((entry) => {
      const sanitizedTab = sanitizeTab(entry?.tab);
      if (!entry || !sanitizedTab || tabIds.has(sanitizedTab.id) || !isValidIdentifier(entry.originalWorkspaceId) || !isNonEmptyString(entry.originalWorkspaceName) || !isValidTimestamp(entry.closedAt)) {
        recovery.discardedRecentlyClosed += 1;
        recovery.hasChanges = true;
        return;
      }

      tabIds.add(sanitizedTab.id);
      recentlyClosed.push({
        tab: sanitizedTab,
        originalWorkspaceId: entry.originalWorkspaceId,
        originalWorkspaceName: entry.originalWorkspaceName.trim(),
        closedAt: entry.closedAt
      });
    });
  }

  const activeWorkspaceId = isValidIdentifier(state.activeWorkspaceId) && workspaceIds.has(state.activeWorkspaceId)
    ? state.activeWorkspaceId
    : workspaces[0]?.id ?? null;
  if (state.activeWorkspaceId !== activeWorkspaceId) {
    recovery.repairedActiveWorkspace = true;
    recovery.hasChanges = true;
  }

  return {
    state: {
      version: STORAGE_VERSION,
      savedAt: isValidTimestamp(state.savedAt) ? state.savedAt : undefined,
      activeWorkspaceId,
      workspaces,
      recentlyClosed
    },
    recovery
  };
}

/**
 * Converts application state to plain JSON and reconstructs custom data
 * structures after loading. HashMap and Stack instances are never serialized.
 */
export class StorageManager {
  constructor(storage = getDefaultStorage(), { key = STORAGE_KEY } = {}) {
    this.storage = storage;
    this.key = key;
  }

  createSnapshot(workspaceManager, tabManager) {
    return {
      version: STORAGE_VERSION,
      savedAt: new Date().toISOString(),
      activeWorkspaceId: workspaceManager.activeWorkspaceId,
      workspaces: workspaceManager.getAllWorkspaces().map((workspace) => ({
        id: workspace.id,
        name: workspace.name,
        createdAt: workspace.createdAt,
        activeTabId: workspace.activeTabId,
        tabs: workspace.tabs.map((tab) => ({ ...tab }))
      })),
      recentlyClosed: tabManager.recentlyClosedManager.getSerializableEntries()
    };
  }

  save(workspaceManager, tabManager) {
    if (!this.storage) {
      return { status: "unavailable" };
    }

    try {
      const snapshot = this.createSnapshot(workspaceManager, tabManager);
      this.storage.setItem(this.key, JSON.stringify(snapshot));
      return { status: "saved", savedAt: snapshot.savedAt };
    } catch (error) {
      return { status: "error", error };
    }
  }

  read() {
    if (!this.storage) {
      return { status: "unavailable" };
    }

    let rawState;
    try {
      rawState = this.storage.getItem(this.key);
    } catch (error) {
      return { status: "error", error };
    }

    if (rawState === null) {
      return { status: "missing" };
    }

    let state;
    try {
      state = JSON.parse(rawState);
    } catch (error) {
      return { status: "corrupted", error };
    }

    if (state?.version !== STORAGE_VERSION) {
      return { status: "incompatible" };
    }

    const sanitized = sanitizeState(state);
    if (!sanitized) {
      return { status: "invalid" };
    }

    return { status: "loaded", ...sanitized };
  }

  restore() {
    const readResult = this.read();
    if (readResult.status !== "loaded") {
      return readResult;
    }

    const workspaceManager = new WorkspaceManager();
    workspaceManager.hydrate(readResult.state.workspaces, readResult.state.activeWorkspaceId);
    const tabManager = new TabManager(workspaceManager);
    tabManager.recentlyClosedManager.hydrate(readResult.state.recentlyClosed);

    return {
      status: "restored",
      workspaceManager,
      tabManager,
      savedAt: readResult.state.savedAt,
      recovery: readResult.recovery
    };
  }

  clear() {
    if (!this.storage) {
      return { status: "unavailable" };
    }

    try {
      this.storage.removeItem(this.key);
      return { status: "cleared" };
    } catch (error) {
      return { status: "error", error };
    }
  }
}

export default StorageManager;
