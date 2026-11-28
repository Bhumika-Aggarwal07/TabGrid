import Stack from "../dsa/Stack.js";

/**
 * Stores closed-tab snapshots in the custom Stack. The Stack top is always
 * the tab that was closed most recently, which naturally gives LIFO restore.
 */
export class RecentlyClosedManager {
  constructor() {
    this.history = new Stack();
  }

  recordClosedTab(workspace, tab) {
    const entry = {
      tab: { ...tab },
      originalWorkspaceId: workspace.id,
      originalWorkspaceName: workspace.name,
      closedAt: new Date().toISOString()
    };

    this.history.push(entry);
    return entry;
  }

  getEntries() {
    // Reading does not change the Stack. Reverse so the top appears first in the UI.
    return [...this.history.items].reverse();
  }

  getSerializableEntries() {
    // Keep Stack order (oldest to newest) so hydration can push entries back correctly.
    return this.history.items.map((entry) => ({
      tab: { ...entry.tab },
      originalWorkspaceId: entry.originalWorkspaceId,
      originalWorkspaceName: entry.originalWorkspaceName,
      closedAt: entry.closedAt
    }));
  }

  hydrate(entries) {
    this.history = new Stack();
    entries.forEach((entry) => {
      this.history.push({
        tab: { ...entry.tab },
        originalWorkspaceId: entry.originalWorkspaceId,
        originalWorkspaceName: entry.originalWorkspaceName,
        closedAt: entry.closedAt
      });
    });
  }

  peekLatest() {
    return this.history.peek();
  }

  removeLatest() {
    return this.history.pop();
  }

  findEntry(tabId) {
    return this.getEntries().find((entry) => entry.tab.id === tabId);
  }

  /**
   * Removes one selected entry while preserving the order of every other item.
   * A temporary custom Stack holds newer entries until they can be pushed back.
   */
  removeEntry(tabId) {
    const heldEntries = new Stack();
    let selectedEntry;

    while (!this.history.isEmpty()) {
      const entry = this.history.pop();
      if (entry.tab.id === tabId) {
        selectedEntry = entry;
        break;
      }

      heldEntries.push(entry);
    }

    while (!heldEntries.isEmpty()) {
      this.history.push(heldEntries.pop());
    }

    return selectedEntry;
  }

  clear() {
    this.history.clear();
  }

  size() {
    return this.history.size();
  }

  isEmpty() {
    return this.history.isEmpty();
  }
}

export default RecentlyClosedManager;
