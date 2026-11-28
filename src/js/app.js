import WorkspaceManager from "./workspace.js";
import TabManager from "./tab-manager.js";
import StorageManager from "./storage-manager.js";
import HashMapVisualizer from "./hashmap-visualizer.js";
import StackVisualizer from "./stack-visualizer.js";

const pageNames = {
  overview: "Overview",
  workspaces: "Workspaces",
  "recently-closed": "Recently Closed",
  "saved-sessions": "Saved Sessions",
  analytics: "Analytics",
  "dsa-visualizer": "DSA Visualizer"
};

const storageManager = new StorageManager();
const restoreResult = storageManager.restore();
const workspaceManager = restoreResult.status === "restored" ? restoreResult.workspaceManager : new WorkspaceManager();
const tabManager = restoreResult.status === "restored" ? restoreResult.tabManager : new TabManager(workspaceManager);
let automaticSavingEnabled = restoreResult.status === "restored" || restoreResult.status === "missing";
const hashMapVisualizer = new HashMapVisualizer(8);
const stackVisualizer = new StackVisualizer();
const cardVariants = ["purple", "blue", "orange"];

const pageViews = document.querySelectorAll("[data-page]");
const pageLinks = document.querySelectorAll("[data-page-link]");
const sidebar = document.querySelector("#sidebar");
const mobileMenuButton = document.querySelector(".mobile-menu-button");
const sidebarScrim = document.querySelector(".sidebar-scrim");
const workspaceDialog = document.querySelector("#workspace-dialog");
const workspaceForm = document.querySelector("#workspace-form");
const workspaceNameInput = document.querySelector("#workspace-name");
const liveAnnouncement = document.querySelector("#live-announcement");
const workspaceCardGrid = document.querySelector("#workspace-card-grid");
const overviewWorkspaceList = document.querySelector("#overview-workspace-list");
const activeWorkspacePanel = document.querySelector("#active-workspace-panel");
const workspaceStat = document.querySelector("#workspace-stat");
const totalTabStat = document.querySelector("#total-tab-stat");
const navWorkspaceCount = document.querySelector("#nav-workspace-count");
const duplicateDialog = document.querySelector("#duplicate-dialog");
const duplicateTabTitle = document.querySelector("#duplicate-tab-title");
const duplicateWorkspaceName = document.querySelector("#duplicate-workspace-name");
const duplicateExistingUrl = document.querySelector("#duplicate-existing-url");
const duplicateMatchCount = document.querySelector("#duplicate-match-count");
const recentlyClosedPanel = document.querySelector("#recently-closed-panel");
const storageStatus = document.querySelector("#storage-status");
const storageStatusLabel = document.querySelector("#storage-status-label");
const storageRecoveryButton = document.querySelector("#storage-recovery-button");
const hashMapVisualizerForm = document.querySelector("#hashmap-visualizer-form");
const hashMapKeyInput = hashMapVisualizerForm.elements.hashmapKey;
const hashMapValueInput = hashMapVisualizerForm.elements.hashmapValue;
const hashMapEntryCount = document.querySelector("#hashmap-entry-count");
const hashMapBucketCount = document.querySelector("#hashmap-bucket-count");
const hashMapProcess = document.querySelector("#hashmap-process");
const hashMapBucketGrid = document.querySelector("#hashmap-bucket-grid");
const hashMapFeedback = document.querySelector("#hashmap-feedback");
const stackVisualizerForm = document.querySelector("#stack-visualizer-form");
const stackValueInput = stackVisualizerForm.elements.stackValue;
const stackSize = document.querySelector("#stack-size");
const stackTopValue = document.querySelector("#stack-top-value");
const stackVisual = document.querySelector("#stack-visual");
const stackFeedback = document.querySelector("#stack-feedback");
let pendingDuplicateOperation = null;

function createSeedData() {
  const seedWorkspaces = [
    {
      name: "Design Studio",
      tabs: [
        { title: "Design inspiration", url: "https://www.behance.net" },
        { title: "Figma", url: "https://www.figma.com" }
      ]
    },
    {
      name: "Reading list",
      tabs: [
        { title: "MDN Web Docs", url: "https://developer.mozilla.org" },
        { title: "CSS-Tricks", url: "https://css-tricks.com" }
      ]
    },
    {
      name: "Side project",
      tabs: [{ title: "GitHub", url: "https://github.com" }]
    }
  ];

  let firstWorkspaceId;
  seedWorkspaces.forEach((seed) => {
    const workspace = workspaceManager.createWorkspace(seed.name);
    firstWorkspaceId ??= workspace.id;
    workspaceManager.setActiveWorkspace(workspace.id);
    seed.tabs.forEach((tab) => tabManager.addTab(tab));
  });

  workspaceManager.setActiveWorkspace(firstWorkspaceId);
}

function createElement(tagName, className, text) {
  const element = document.createElement(tagName);
  if (className) element.className = className;
  if (text !== undefined) element.textContent = text;
  return element;
}

function createButton(label, action, value, className = "button button-secondary") {
  const button = createElement("button", className, label);
  button.type = "button";
  button.dataset.action = action;
  if (value) button.dataset.value = value;
  return button;
}

function createIcon(symbolId) {
  const svg = document.createElementNS("http://www.w3.org/2000/svg", "svg");
  const use = document.createElementNS("http://www.w3.org/2000/svg", "use");
  svg.classList.add("icon");
  use.setAttribute("href", symbolId);
  svg.append(use);
  return svg;
}

function workspaceMonogram(name) {
  return name
    .split(/\s+/)
    .slice(0, 2)
    .map((word) => word.charAt(0))
    .join("")
    .toUpperCase();
}

function formatCount(count) {
  return String(count).padStart(2, "0");
}

function formatCreatedAt(isoTimestamp) {
  return `Created ${new Intl.DateTimeFormat(undefined, { month: "short", day: "numeric" }).format(new Date(isoTimestamp))}`;
}

function formatClosedAt(isoTimestamp) {
  const elapsedMilliseconds = Date.now() - new Date(isoTimestamp).getTime();
  const elapsedMinutes = Math.floor(elapsedMilliseconds / 60000);
  if (elapsedMinutes < 1) return "Closed just now";
  if (elapsedMinutes < 60) return `Closed ${elapsedMinutes} min ago`;
  if (elapsedMinutes < 1440) return `Closed ${Math.floor(elapsedMinutes / 60)} hr ago`;
  return `Closed ${new Intl.DateTimeFormat(undefined, { month: "short", day: "numeric" }).format(new Date(isoTimestamp))}`;
}

function announce(message) {
  liveAnnouncement.textContent = message;
}

function updateStorageStatus(result) {
  const warningStates = ["corrupted", "incompatible", "invalid"];
  const errorStates = ["error", "unavailable"];
  storageStatus.classList.toggle("is-warning", warningStates.includes(result.status));
  storageStatus.classList.toggle("is-error", errorStates.includes(result.status));
  storageRecoveryButton.hidden = !warningStates.includes(result.status);

  const labels = {
    saved: "Saved locally",
    restored: "Saved data restored",
    missing: "No saved data yet",
    unavailable: "Storage unavailable",
    error: "Could not save data",
    corrupted: "Saved data needs recovery",
    incompatible: "Saved data needs recovery",
    invalid: "Saved data needs recovery"
  };
  storageStatusLabel.textContent = labels[result.status] ?? "Storage status unknown";
}

function saveApplicationState() {
  if (!automaticSavingEnabled) return;

  updateStorageStatus(storageManager.save(workspaceManager, tabManager));
}

function closeMobileNavigation() {
  document.body.classList.remove("nav-open");
  mobileMenuButton.setAttribute("aria-expanded", "false");
  mobileMenuButton.setAttribute("aria-label", "Open navigation");
}

function showPage(pageName) {
  if (!Object.prototype.hasOwnProperty.call(pageNames, pageName)) return;

  pageViews.forEach((view) => {
    const isCurrentPage = view.dataset.page === pageName;
    view.hidden = !isCurrentPage;
    view.classList.toggle("is-visible", isCurrentPage);
  });

  pageLinks.forEach((link) => {
    const isCurrentPage = link.dataset.pageLink === pageName;
    if (link.classList.contains("nav-link")) {
      link.classList.toggle("is-active", isCurrentPage);
      if (isCurrentPage) {
        link.setAttribute("aria-current", "page");
      } else {
        link.removeAttribute("aria-current");
      }
    }
  });

  document.querySelector("#breadcrumb-current").textContent = pageNames[pageName];
  document.title = `${pageNames[pageName]} — TabFlow`;
  closeMobileNavigation();
}

function openWorkspaceDialog() {
  workspaceDialog.showModal();
  workspaceNameInput.focus();
}

function createWorkspaceVisual(variant) {
  const visual = createElement("div", `workspace-card-visual visual-${variant}`);
  visual.setAttribute("aria-hidden", "true");
  visual.append(createElement("span", "visual-shape shape-one"), createElement("span", "visual-shape shape-two"));

  const windowPreview = createElement("span", "visual-window");
  windowPreview.append(createElement("i"), createElement("i"), createElement("i"), createElement("b"), createElement("em"));
  visual.append(windowPreview);
  return visual;
}

function createWorkspaceCard(workspace, index) {
  const isActive = workspace.id === workspaceManager.activeWorkspaceId;
  const variant = cardVariants[index % cardVariants.length];
  const card = createElement("article", `workspace-card workspace-card-${variant}`);
  card.classList.toggle("is-active-workspace", isActive);

  const top = createElement("div", "workspace-card-top");
  const icon = createElement("span", "workspace-card-icon");
  icon.append(createIcon("#i-folder"));
  top.append(icon);
  if (isActive) {
    top.append(createElement("span", "workspace-card-label", "ACTIVE"));
  }

  const title = createElement("h2", "", workspace.name);
  const description = createElement("p", "", isActive ? "Your active workspace" : "Switch here to organize its tabs");
  const actions = createElement("div", "workspace-card-actions");
  actions.append(
    createButton(isActive ? "Active" : "Open", "switch-workspace", workspace.id, "button button-primary"),
    createButton("Rename", "rename-workspace", workspace.id),
    createButton("Delete", "delete-workspace", workspace.id, "button button-secondary workspace-danger")
  );
  actions.querySelector('[data-action="switch-workspace"]').disabled = isActive;

  const footer = createElement("div", "workspace-card-footer");
  const tabCount = createElement("span");
  const count = createElement("strong", "", formatCount(workspace.tabs.length));
  tabCount.append(count, document.createTextNode(" tabs"));
  footer.append(tabCount, createElement("span", "", formatCreatedAt(workspace.createdAt)));

  card.append(top, createWorkspaceVisual(variant), title, description, actions, footer);
  return card;
}

function renderWorkspaceCards(workspaces) {
  workspaceCardGrid.replaceChildren();
  if (!workspaces.length) {
    workspaceCardGrid.append(createElement("p", "workspace-empty-card", "No workspaces yet. Create one to start organizing your tabs."));
    return;
  }

  workspaces.forEach((workspace, index) => workspaceCardGrid.append(createWorkspaceCard(workspace, index)));
}

function renderOverviewWorkspaces(workspaces) {
  overviewWorkspaceList.replaceChildren();
  if (!workspaces.length) {
    overviewWorkspaceList.append(createElement("p", "workspace-empty-copy", "Create your first workspace to begin."));
    return;
  }

  workspaces.forEach((workspace, index) => {
    const isActive = workspace.id === workspaceManager.activeWorkspaceId;
    const row = createButton("", "switch-workspace", workspace.id, "workspace-row workspace-row-button");
    row.classList.toggle("is-active-workspace", isActive);
    row.setAttribute("aria-label", `Switch to ${workspace.name}`);

    const monogram = createElement("span", `workspace-monogram monogram-${cardVariants[index % cardVariants.length]}`, workspaceMonogram(workspace.name));
    const copy = createElement("span", "workspace-row-copy");
    copy.append(createElement("strong", "", workspace.name));
    copy.append(createElement("small", isActive ? "workspace-active-copy" : "", isActive ? "Active workspace" : formatCreatedAt(workspace.createdAt)));
    const count = createElement("span", "workspace-tab-count");
    count.append(document.createTextNode(formatCount(workspace.tabs.length)), createElement("small", "", " tabs"));

    row.append(monogram, copy, count);
    overviewWorkspaceList.append(row);
  });
}

function createTabItem(tab, activeTabId) {
  const item = createElement("li", "tab-item");
  item.classList.toggle("is-active-tab", tab.id === activeTabId);

  const selectButton = createButton("", "switch-tab", tab.id, "tab-select");
  selectButton.append(createElement("strong", "", tab.title), createElement("small", "", tab.url));
  const actions = createElement("div", "tab-item-actions");
  actions.append(
    createButton("Open", "open-tab", tab.id),
    createButton("Close", "close-tab", tab.id, "button button-secondary workspace-danger")
  );

  item.append(selectButton);
  if (tab.id === activeTabId) item.append(createElement("span", "tab-active-label", "ACTIVE"));
  item.append(actions);
  return item;
}

function renderActiveWorkspace() {
  activeWorkspacePanel.replaceChildren();
  const workspace = workspaceManager.getActiveWorkspace();
  if (!workspace) {
    activeWorkspacePanel.append(createElement("p", "workspace-tab-empty", "No active workspace. Create a workspace to start adding simulated browser tabs."));
    return;
  }

  const heading = createElement("div", "active-workspace-heading");
  const headingCopy = createElement("div");
  headingCopy.append(createElement("p", "section-overline", "ACTIVE WORKSPACE"), createElement("h2", "", workspace.name));
  headingCopy.append(createElement("p", "active-workspace-meta", `${workspace.tabs.length} tab${workspace.tabs.length === 1 ? "" : "s"} · ${formatCreatedAt(workspace.createdAt)}`));
  const workspaceActions = createElement("div", "active-workspace-actions");
  workspaceActions.append(
    createButton("Rename", "rename-workspace", workspace.id),
    createButton("Delete workspace", "delete-workspace", workspace.id, "button button-secondary workspace-danger")
  );
  heading.append(headingCopy, workspaceActions);

  const form = createElement("form", "tab-form");
  form.id = "tab-form";
  const titleInput = createElement("input", "text-input");
  titleInput.name = "tabTitle";
  titleInput.placeholder = "Tab title (optional)";
  titleInput.maxLength = 80;
  const urlInput = createElement("input", "text-input");
  urlInput.name = "tabUrl";
  urlInput.type = "url";
  urlInput.placeholder = "https://example.com";
  urlInput.required = true;
  const addButton = createElement("button", "button button-primary", "Add tab");
  addButton.type = "submit";
  form.append(titleInput, urlInput, addButton, createElement("p", "tab-form-message"));

  activeWorkspacePanel.append(heading, form);
  if (!workspace.tabs.length) {
    activeWorkspacePanel.append(createElement("p", "workspace-tab-empty", "This workspace is clear. Add a URL to create its first simulated browser tab."));
    return;
  }

  const tabList = createElement("ul", "tab-list");
  workspace.tabs.forEach((tab) => tabList.append(createTabItem(tab, workspace.activeTabId)));
  activeWorkspacePanel.append(tabList);
}

function createRecentlyClosedItem(entry) {
  const item = createElement("li", "recent-tab-item");
  const icon = createElement("span", "recent-tab-icon");
  icon.append(createIcon("#i-clock"));

  const copy = createElement("div", "recent-tab-copy");
  const title = createElement("strong", "", entry.tab.title);
  const url = createElement("a", "", entry.tab.url);
  url.href = entry.tab.url;
  url.target = "_blank";
  url.rel = "noreferrer";
  copy.append(title, url, createElement("small", "", `${entry.originalWorkspaceName} · ${formatClosedAt(entry.closedAt)}`));

  item.append(icon, copy, createButton("Restore", "restore-recent", entry.tab.id, "button button-primary"));
  return item;
}

function renderRecentlyClosed() {
  recentlyClosedPanel.replaceChildren();
  const entries = tabManager.getRecentlyClosedTabs();
  if (!entries.length) {
    const emptyState = createElement("div", "recent-empty-state");
    const icon = createElement("span", "empty-circle");
    icon.append(createIcon("#i-clock"));
    emptyState.append(icon, createElement("span", "empty-kicker", "A SOFT LANDING"), createElement("h2", "", "Nothing closed just yet."), createElement("p", "", "Closed tabs will wait here, ready to return to your flow."));
    recentlyClosedPanel.append(emptyState);
    return;
  }

  const heading = createElement("div", "recently-closed-heading");
  const copy = createElement("div");
  copy.append(createElement("p", "section-overline", "RECENTLY CLOSED"), createElement("h2", "", "Bring a tab back"), createElement("span", "recent-count", `${entries.length} closed tab${entries.length === 1 ? "" : "s"}`));
  const actions = createElement("div", "active-workspace-actions");
  actions.append(
    createButton("Restore latest", "restore-latest", "", "button button-primary"),
    createButton("Clear history", "clear-recent", "", "button button-secondary workspace-danger")
  );
  heading.append(copy, actions);

  const list = createElement("ul", "recent-tab-list");
  entries.forEach((entry) => list.append(createRecentlyClosedItem(entry)));
  recentlyClosedPanel.append(heading, list);
}

function showHashDetails(hashDetails) {
  hashMapProcess.textContent = `Input: ${hashDetails.input} · Hash: ${hashDetails.hash} · Bucket index: ${hashDetails.bucketIndex}`;
}

function renderHashMapVisualizer(state, highlightedBucketIndex, matchedKey) {
  hashMapEntryCount.textContent = formatCount(state.size);
  hashMapBucketCount.textContent = formatCount(state.bucketCount);
  hashMapBucketGrid.replaceChildren();

  state.buckets.forEach((bucket) => {
    const bucketElement = createElement("div", "visualizer-bucket");
    bucketElement.classList.toggle("is-highlighted", bucket.index === highlightedBucketIndex);
    bucketElement.append(createElement("span", "bucket-label", `BUCKET ${String(bucket.index).padStart(2, "0")}`));

    const chain = createElement("div", "bucket-chain");
    if (!bucket.entries.length) {
      chain.append(createElement("span", "bucket-empty", "empty"));
    } else {
      bucket.entries.forEach((entry, index) => {
        if (index > 0) chain.append(createElement("span", "bucket-arrow", "→"));
        const entryElement = createElement("span", "bucket-entry", `${String(entry.key)} : ${String(entry.value)}`);
        entryElement.classList.toggle("is-match", entry.key === matchedKey);
        chain.append(entryElement);
      });
    }

    bucketElement.append(chain);
    hashMapBucketGrid.append(bucketElement);
  });
}

function renderStackVisualizer(state) {
  stackSize.textContent = formatCount(state.size);
  stackTopValue.textContent = state.top === undefined ? "Empty" : String(state.top);
  stackVisual.replaceChildren();
  stackVisual.append(createElement("span", "stack-top-label", "TOP ↓ most recent"));

  if (state.isEmpty) {
    stackVisual.append(createElement("p", "stack-empty-copy", "The stack is empty. Push a value to begin."));
  } else {
    [...state.items].reverse().forEach((item, index) => {
      const element = createElement("div", "stack-visual-item", String(item));
      element.classList.toggle("is-top", index === 0);
      stackVisual.append(element);
    });
  }

  stackVisual.append(createElement("div", "stack-base-line"));
}

function showHashMapFeedback(result, key) {
  if (result.hashDetails) showHashDetails(result.hashDetails);
  if (result.action === "inserted") {
    hashMapFeedback.textContent = result.collision ? `Collision detected. Key “${key}” was added to the existing bucket chain.` : `Key “${key}” inserted into bucket ${result.hashDetails.bucketIndex}.`;
  }
  if (result.action === "updated") hashMapFeedback.textContent = `Existing key “${key}” was updated in bucket ${result.hashDetails.bucketIndex}.`;
  if (result.action === "found") hashMapFeedback.textContent = `Key “${key}” found successfully: ${String(result.value)}.`;
  if (result.action === "deleted") hashMapFeedback.textContent = `Key “${key}” was deleted from bucket ${result.hashDetails.bucketIndex}.`;
  if (result.action === "not-found") hashMapFeedback.textContent = `Key “${key}” was not found in bucket ${result.hashDetails.bucketIndex}.`;
  if (result.action === "reset") hashMapFeedback.textContent = "HashMap reset. All buckets are empty.";

  renderHashMapVisualizer(result.state, result.hashDetails?.bucketIndex, result.action === "found" ? key : undefined);
}

function showStackFeedback(result) {
  if (result.action === "pushed") stackFeedback.textContent = `Element “${result.value}” pushed to the TOP of the stack.`;
  if (result.action === "popped") stackFeedback.textContent = `Top element “${result.value}” popped successfully.`;
  if (result.action === "peeked") stackFeedback.textContent = `Peek accessed “${result.value}” without removing it.`;
  if (result.action === "empty") stackFeedback.textContent = "The stack is empty, so there is no top element to remove or inspect.";
  if (result.action === "reset") stackFeedback.textContent = "Stack reset. It is now empty.";

  renderStackVisualizer(result.state);
}

function renderWorkspaceData() {
  const workspaces = workspaceManager.getAllWorkspaces();
  const totalTabs = workspaces.reduce((total, workspace) => total + workspace.tabs.length, 0);

  workspaceStat.textContent = formatCount(workspaces.length);
  navWorkspaceCount.textContent = formatCount(workspaces.length);
  totalTabStat.textContent = formatCount(totalTabs);
  renderWorkspaceCards(workspaces);
  renderOverviewWorkspaces(workspaces);
  renderActiveWorkspace();
  renderRecentlyClosed();
}

function switchWorkspace(workspaceId) {
  const workspace = workspaceManager.getWorkspace(workspaceId);
  if (!workspace || !workspaceManager.setActiveWorkspace(workspaceId)) return;

  renderWorkspaceData();
  saveApplicationState();
  announce(`${workspace.name} is now the active workspace.`);
}

function renameWorkspace(workspaceId) {
  const workspace = workspaceManager.getWorkspace(workspaceId);
  if (!workspace) return;

  const name = window.prompt("Rename workspace", workspace.name);
  if (name === null) return;

  try {
    const updatedWorkspace = workspaceManager.renameWorkspace(workspaceId, name);
    renderWorkspaceData();
    saveApplicationState();
    announce(`Workspace renamed to ${updatedWorkspace.name}.`);
  } catch (error) {
    window.alert(error.message);
  }
}

function deleteWorkspace(workspaceId) {
  const workspace = workspaceManager.getWorkspace(workspaceId);
  if (!workspace) return;

  if (!window.confirm(`Delete “${workspace.name}”? This cannot be undone in the current session.`)) return;

  const isActiveWorkspaceWithTabs = workspaceId === workspaceManager.activeWorkspaceId && workspace.tabs.length > 0;
  if (isActiveWorkspaceWithTabs) {
    const message = `“${workspace.name}” is active and contains ${workspace.tabs.length} tab${workspace.tabs.length === 1 ? "" : "s"}. Delete it and all of its simulated tabs?`;
    if (!window.confirm(message)) return;
  }

  tabManager.removeWorkspaceTabs(workspace);
  const result = workspaceManager.deleteWorkspace(workspaceId, { confirmActiveWithTabs: isActiveWorkspaceWithTabs });

  if (result.deleted) {
    renderWorkspaceData();
    saveApplicationState();
    announce(`${workspace.name} was deleted.`);
  }
}

function handleWorkspaceAction(event) {
  const button = event.target.closest("[data-action]");
  if (!button) return;

  if (button.dataset.action === "switch-workspace") switchWorkspace(button.dataset.value);
  if (button.dataset.action === "rename-workspace") renameWorkspace(button.dataset.value);
  if (button.dataset.action === "delete-workspace") deleteWorkspace(button.dataset.value);
}

function handleTabAction(event) {
  const button = event.target.closest("[data-action]");
  if (!button) return;

  const { action, value: tabId } = button.dataset;
  if (action === "switch-tab" && tabManager.switchTab(tabId)) {
    renderActiveWorkspace();
    saveApplicationState();
    announce("Active tab changed.");
  }

  if (action === "close-tab") {
    const closedTab = tabManager.closeTab(tabId);
    if (closedTab) {
      renderWorkspaceData();
      saveApplicationState();
      announce(`${closedTab.title} was closed.`);
    }
  }

  if (action === "open-tab") {
    const tab = tabManager.getTabs().find((candidate) => candidate.id === tabId);
    if (tab) {
      window.open(tab.url, "_blank", "noopener,noreferrer");
      announce(`${tab.title} opened in a new browser tab.`);
    }
  }
}

function addTabToActiveWorkspace(request) {
  const tab = tabManager.addTab(request);
  renderWorkspaceData();
  saveApplicationState();
  announce(`${tab.title} was added to ${workspaceManager.getActiveWorkspace().name}.`);
}

function showDuplicateWarning(operation, matches) {
  const existingMatch = matches[0];
  pendingDuplicateOperation = { operation, matches };
  duplicateTabTitle.textContent = existingMatch.tabTitle;
  duplicateWorkspaceName.textContent = existingMatch.workspaceName;
  duplicateExistingUrl.textContent = existingMatch.url;
  duplicateExistingUrl.href = existingMatch.url;
  duplicateMatchCount.textContent = matches.length > 1 ? `${matches.length} matching tabs are already open.` : "One matching tab is already open.";
  duplicateDialog.showModal();
}

function closeDuplicateWarning() {
  pendingDuplicateOperation = null;
  if (duplicateDialog.open) duplicateDialog.close();
}

function reportRestoration(result) {
  if (!result.restored) {
    announce("This tab cannot be restored because no workspace is available.");
    return;
  }

  renderWorkspaceData();
  saveApplicationState();
  showPage("workspaces");
  if (result.restoredToOriginalWorkspace) {
    announce(`${result.tab.title} was restored to ${result.workspace.name}.`);
  } else {
    announce(`${result.tab.title} was restored to active workspace ${result.workspace.name} because its original workspace no longer exists.`);
  }
}

function restoreRecentlyClosedTab(tabId) {
  const result = tabManager.restoreRecentlyClosedTab(tabId);
  if (result.requiresDuplicateDecision) {
    showDuplicateWarning({ type: "restore", tabId }, result.duplicateMatches);
    return;
  }

  reportRestoration(result);
}

function clearRecentlyClosedHistory() {
  if (!tabManager.getRecentlyClosedCount()) return;
  if (!window.confirm("Clear all recently closed tabs? This history cannot be restored after clearing.")) return;

  tabManager.clearRecentlyClosedTabs();
  renderRecentlyClosed();
  saveApplicationState();
  announce("Recently closed history was cleared.");
}

pageLinks.forEach((link) => {
  link.addEventListener("click", (event) => {
    event.preventDefault();
    showPage(link.dataset.pageLink);
  });
});

document.querySelectorAll("[data-open-workspace-dialog]").forEach((button) => {
  button.addEventListener("click", openWorkspaceDialog);
});

document.querySelectorAll("[data-close-workspace-dialog]").forEach((button) => {
  button.addEventListener("click", () => workspaceDialog.close());
});

workspaceDialog.addEventListener("click", (event) => {
  if (event.target === workspaceDialog) workspaceDialog.close();
});

duplicateDialog.addEventListener("click", (event) => {
  if (event.target === duplicateDialog) closeDuplicateWarning();

  const button = event.target.closest("[data-duplicate-action]");
  if (!button) return;

  const { action } = button.dataset;
  if (action === "cancel") {
    const cancelledOperation = pendingDuplicateOperation?.operation;
    closeDuplicateWarning();
    announce(cancelledOperation?.type === "restore" ? "Tab restoration was cancelled." : "Duplicate tab was not added.");
  }

  if (action === "open-anyway" && pendingDuplicateOperation) {
    const { operation } = pendingDuplicateOperation;
    closeDuplicateWarning();
    if (operation.type === "add") {
      addTabToActiveWorkspace(operation.request);
    }
    if (operation.type === "restore") {
      reportRestoration(tabManager.restoreRecentlyClosedTab(operation.tabId, { allowDuplicate: true }));
    }
  }

  if (action === "switch" && pendingDuplicateOperation) {
    const existingMatch = pendingDuplicateOperation.matches[0];
    closeDuplicateWarning();
    workspaceManager.setActiveWorkspace(existingMatch.workspaceId);
    tabManager.switchTab(existingMatch.tabId);
    renderWorkspaceData();
    saveApplicationState();
    showPage("workspaces");
    announce(`Switched to ${existingMatch.tabTitle} in ${existingMatch.workspaceName}.`);
  }
});

workspaceForm.addEventListener("submit", (event) => {
  event.preventDefault();
  const name = workspaceNameInput.value.trim();
  if (!name) {
    workspaceNameInput.focus();
    return;
  }

  const workspace = workspaceManager.createWorkspace(name);
  workspaceManager.setActiveWorkspace(workspace.id);
  renderWorkspaceData();
  saveApplicationState();
  workspaceForm.reset();
  workspaceDialog.close();
  announce(`${workspace.name} was created and is now active.`);
});

workspaceCardGrid.addEventListener("click", handleWorkspaceAction);
overviewWorkspaceList.addEventListener("click", handleWorkspaceAction);
activeWorkspacePanel.addEventListener("click", (event) => {
  handleWorkspaceAction(event);
  handleTabAction(event);
});

recentlyClosedPanel.addEventListener("click", (event) => {
  const button = event.target.closest("[data-action]");
  if (!button) return;

  if (button.dataset.action === "restore-latest") restoreRecentlyClosedTab();
  if (button.dataset.action === "restore-recent") restoreRecentlyClosedTab(button.dataset.value);
  if (button.dataset.action === "clear-recent") clearRecentlyClosedHistory();
});

activeWorkspacePanel.addEventListener("submit", (event) => {
  if (event.target.id !== "tab-form") return;
  event.preventDefault();
  const form = event.target;
  const feedback = form.querySelector(".tab-form-message");
  const formData = new FormData(form);

  try {
    const request = { title: formData.get("tabTitle"), url: formData.get("tabUrl") };
    const duplicateMatches = tabManager.getDuplicateMatches(request.url);
    if (duplicateMatches.length) {
      showDuplicateWarning({ type: "add", request }, duplicateMatches);
      return;
    }

    addTabToActiveWorkspace(request);
  } catch (error) {
    feedback.textContent = error.message;
  }
});

hashMapVisualizerForm.addEventListener("submit", (event) => {
  event.preventDefault();
  const key = hashMapKeyInput.value.trim();
  const value = hashMapValueInput.value.trim();
  if (!key || !value) {
    hashMapFeedback.textContent = "Enter both a key and a value before inserting.";
    return;
  }

  showHashMapFeedback(hashMapVisualizer.insert(key, value), key);
});

hashMapVisualizerForm.addEventListener("click", (event) => {
  const button = event.target.closest("[data-hashmap-action]");
  if (!button) return;

  const key = hashMapKeyInput.value.trim();
  if (button.dataset.hashmapAction === "reset") {
    hashMapProcess.textContent = "Enter a key to inspect its hash and bucket.";
    showHashMapFeedback(hashMapVisualizer.reset());
    return;
  }

  if (!key) {
    hashMapFeedback.textContent = "Enter a key before searching or deleting.";
    return;
  }

  if (button.dataset.hashmapAction === "search") showHashMapFeedback(hashMapVisualizer.search(key), key);
  if (button.dataset.hashmapAction === "delete") showHashMapFeedback(hashMapVisualizer.delete(key), key);
});

stackVisualizerForm.addEventListener("submit", (event) => {
  event.preventDefault();
  const value = stackValueInput.value.trim();
  if (!value) {
    stackFeedback.textContent = "Enter a value before pushing it onto the stack.";
    return;
  }

  showStackFeedback(stackVisualizer.push(value));
  stackVisualizerForm.reset();
});

stackVisualizerForm.addEventListener("click", (event) => {
  const button = event.target.closest("[data-stack-action]");
  if (!button) return;

  if (button.dataset.stackAction === "pop") showStackFeedback(stackVisualizer.pop());
  if (button.dataset.stackAction === "peek") showStackFeedback(stackVisualizer.peek());
  if (button.dataset.stackAction === "reset") showStackFeedback(stackVisualizer.reset());
});

mobileMenuButton.addEventListener("click", () => {
  const isOpen = document.body.classList.toggle("nav-open");
  mobileMenuButton.setAttribute("aria-expanded", String(isOpen));
  mobileMenuButton.setAttribute("aria-label", isOpen ? "Close navigation" : "Open navigation");
});

sidebarScrim.addEventListener("click", closeMobileNavigation);
sidebar.addEventListener("keydown", (event) => {
  if (event.key === "Escape") closeMobileNavigation();
});

storageRecoveryButton.addEventListener("click", () => {
  if (!window.confirm("Reset saved TabFlow data? The corrupted or incompatible saved data will be permanently removed.")) return;

  const result = storageManager.clear();
  updateStorageStatus(result);
  if (result.status === "cleared") {
    window.location.reload();
  }
});

if (restoreResult.status !== "restored") {
  createSeedData();
}
renderWorkspaceData();
renderHashMapVisualizer(hashMapVisualizer.getState());
renderStackVisualizer(stackVisualizer.getState());
updateStorageStatus(restoreResult);
if (restoreResult.status === "missing") {
  saveApplicationState();
}
