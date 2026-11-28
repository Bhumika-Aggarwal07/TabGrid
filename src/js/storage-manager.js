import WorkspaceManager from "./workspace.js";
import TabManager from "./tab-manager.js";

export const STORAGE_KEY = "tabflow.app-state";
export const STORAGE_VERSION = 1;

function getDefaultStorage() {
  try {
    return globalThis.localStorage;
  } catch {
    return null;
  }
}

function isNonEmptyString(value) {
  return typeof value === "string" && value.length > 0;
}

function isSerializedTab(tab) {
  return Boolean(tab) && isNonEmptyString(tab.id) && isNonEmptyString(tab.title) && isNonEmptyString(tab.url) && isNonEmptyString(tab.createdAt);
}

function isSerializedWorkspace(workspace) {
  return Boolean(workspace) && isNonEmptyString(workspace.id) && isNonEmptyString(workspace.name) && isNonEmptyString(workspace.createdAt) && Array.isArray(workspace.tabs) && workspace.tabs.every(isSerializedTab) && (workspace.activeTabId === null || typeof workspace.activeTabId === "string");
}

function isSerializedRecentlyClosedEntry(entry) {
  return Boolean(entry) && isSerializedTab(entry.tab) && isNonEmptyString(entry.originalWorkspaceId) && isNonEmptyString(entry.originalWorkspaceName) && isNonEmptyString(entry.closedAt);
}

function isCompatibleState(state) {
  return Boolean(state) && state.version === STORAGE_VERSION && Array.isArray(state.workspaces) && state.workspaces.every(isSerializedWorkspace) && (state.activeWorkspaceId === null || typeof state.activeWorkspaceId === "string") && Array.isArray(state.recentlyClosed) && state.recentlyClosed.every(isSerializedRecentlyClosedEntry);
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

    if (!isCompatibleState(state)) {
      return { status: "invalid" };
    }

    return { status: "loaded", state };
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
    tabManager.syncDuplicateIndex();

    return { status: "restored", workspaceManager, tabManager, savedAt: readResult.state.savedAt };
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
