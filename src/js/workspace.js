import HashMap from "../dsa/HashMap.js";

let generatedIdCount = 0;

function createId(prefix) {
  if (globalThis.crypto?.randomUUID) {
    return `${prefix}-${globalThis.crypto.randomUUID()}`;
  }

  generatedIdCount += 1;
  return `${prefix}-${Date.now().toString(36)}-${generatedIdCount}`;
}

function normalizeName(name) {
  if (typeof name !== "string" || !name.trim()) {
    throw new TypeError("A workspace name is required.");
  }

  return name.trim();
}

/**
 * Owns workspace state. Workspaces are indexed by ID with the custom
 * HashMap, while workspaceOrder keeps their display order stable for the UI.
 */
export class WorkspaceManager {
  constructor({ idFactory = createId } = {}) {
    this.workspacesById = new HashMap();
    this.workspaceOrder = [];
    this.activeWorkspaceId = null;
    this.idFactory = idFactory;
  }

  createWorkspace(name) {
    const workspace = {
      id: this.idFactory("workspace"),
      name: normalizeName(name),
      createdAt: new Date().toISOString(),
      tabs: [],
      activeTabId: null
    };

    this.workspacesById.set(workspace.id, workspace);
    this.workspaceOrder.push(workspace.id);

    if (!this.activeWorkspaceId) {
      this.activeWorkspaceId = workspace.id;
    }

    return workspace;
  }

  getWorkspace(workspaceId) {
    return this.workspacesById.get(workspaceId);
  }

  getAllWorkspaces() {
    return this.workspaceOrder
      .map((workspaceId) => this.workspacesById.get(workspaceId))
      .filter(Boolean);
  }

  getActiveWorkspace() {
    return this.activeWorkspaceId ? this.getWorkspace(this.activeWorkspaceId) : undefined;
  }

  setActiveWorkspace(workspaceId) {
    if (!this.workspacesById.has(workspaceId)) {
      return false;
    }

    this.activeWorkspaceId = workspaceId;
    return true;
  }

  renameWorkspace(workspaceId, name) {
    const workspace = this.getWorkspace(workspaceId);
    if (!workspace) {
      return undefined;
    }

    workspace.name = normalizeName(name);
    return workspace;
  }

  /**
   * Rebuilds the custom HashMap from validated plain workspace data.
   * StorageManager calls this after JSON has been parsed and checked.
   */
  hydrate(workspaces, activeWorkspaceId) {
    this.workspacesById = new HashMap();
    this.workspaceOrder = [];

    workspaces.forEach((savedWorkspace) => {
      const tabs = savedWorkspace.tabs.map((tab) => ({ ...tab }));
      const activeTabId = tabs.some((tab) => tab.id === savedWorkspace.activeTabId) ? savedWorkspace.activeTabId : null;
      const workspace = {
        id: savedWorkspace.id,
        name: savedWorkspace.name,
        createdAt: savedWorkspace.createdAt,
        tabs,
        activeTabId
      };

      this.workspacesById.set(workspace.id, workspace);
      this.workspaceOrder.push(workspace.id);
    });

    this.activeWorkspaceId = this.workspacesById.has(activeWorkspaceId) ? activeWorkspaceId : this.workspaceOrder[0] ?? null;
  }

  /**
   * An active workspace with tabs needs an explicit second confirmation.
   * The UI uses requiresConfirmation to ask the user before retrying.
   */
  deleteWorkspace(workspaceId, { confirmActiveWithTabs = false } = {}) {
    const workspace = this.getWorkspace(workspaceId);
    if (!workspace) {
      return { deleted: false, reason: "not-found" };
    }

    const isActiveWorkspace = workspaceId === this.activeWorkspaceId;
    if (isActiveWorkspace && workspace.tabs.length > 0 && !confirmActiveWithTabs) {
      return { deleted: false, reason: "active-workspace-has-tabs", requiresConfirmation: true };
    }

    this.workspacesById.delete(workspaceId);
    this.workspaceOrder = this.workspaceOrder.filter((id) => id !== workspaceId);

    if (isActiveWorkspace) {
      this.activeWorkspaceId = this.workspaceOrder[0] ?? null;
    }

    return { deleted: true, workspace };
  }

  size() {
    return this.workspacesById.size();
  }
}

export default WorkspaceManager;
