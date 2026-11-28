import WorkspaceManager from "./workspace.js";
import TabManager from "./tab-manager.js";
import StorageManager from "./storage-manager.js";
import { normalizeUrl } from "./duplicate-detector.js";

const storageManager = new StorageManager();
const restoreResult = storageManager.restore();
const workspaceManager = restoreResult.status === "restored" ? restoreResult.workspaceManager : new WorkspaceManager();
const tabManager = restoreResult.status === "restored" ? restoreResult.tabManager : new TabManager(workspaceManager);
let automaticSavingEnabled = restoreResult.status === "restored" || restoreResult.status === "missing";
let pendingDuplicateOperation = null;

const workspaceDialog = document.querySelector("#workspace-dialog");
const workspaceForm = document.querySelector("#workspace-form");
const workspaceNameInput = document.querySelector("#workspace-name");
const workspaceSwitcher = document.querySelector("#workspace-switcher");
const activeWorkspacePanel = document.querySelector("#active-workspace-panel");
const activeWorkspaceTitle = document.querySelector("#active-workspace-title");
const activeWorkspaceSummary = document.querySelector("#active-workspace-summary");
const renameWorkspaceButton = document.querySelector("#rename-active-workspace");
const deleteWorkspaceButton = document.querySelector("#delete-active-workspace");
const closeSelectedTabButton = document.querySelector("#close-selected-tab");
const recentlyClosedToggle = document.querySelector("#recently-closed-toggle");
const recentlyClosedPopover = document.querySelector("#recently-closed-popover");
const recentlyClosedCount = document.querySelector("#recently-closed-count");
const duplicateDialog = document.querySelector("#duplicate-dialog");
const duplicateTabTitle = document.querySelector("#duplicate-tab-title");
const duplicateWorkspaceName = document.querySelector("#duplicate-workspace-name");
const duplicateExistingUrl = document.querySelector("#duplicate-existing-url");
const duplicateMatchCount = document.querySelector("#duplicate-match-count");
const storageStatus = document.querySelector("#storage-status");
const storageStatusLabel = document.querySelector("#storage-status-label");
const storageRecoveryButton = document.querySelector("#storage-recovery-button");
const dsaDialog = document.querySelector("#dsa-dialog");
const liveHashLookupForm = document.querySelector("#live-hash-lookup-form");
const liveHashUrlInput = document.querySelector("#live-hash-url");
const liveHashEntryCount = document.querySelector("#live-hashmap-entry-count");
const liveHashBucketCount = document.querySelector("#live-hashmap-bucket-count");
const liveHashProcess = document.querySelector("#live-hashmap-process");
const liveHashBucketGrid = document.querySelector("#live-hashmap-bucket-grid");
const liveDsaContext = document.querySelector("#live-dsa-context");
const liveStackSize = document.querySelector("#live-stack-size");
const liveStackTop = document.querySelector("#live-stack-top");
const liveStackVisual = document.querySelector("#live-stack-visual");
const liveAnnouncement = document.querySelector("#live-announcement");

function createSeedData() {
  const seedWorkspaces = [
    { name: "Design Studio", tabs: [{ title: "Design inspiration", url: "https://www.behance.net" }, { title: "Figma", url: "https://www.figma.com" }] },
    { name: "Reading list", tabs: [{ title: "MDN Web Docs", url: "https://developer.mozilla.org" }, { title: "CSS-Tricks", url: "https://css-tricks.com" }] },
    { name: "Side project", tabs: [{ title: "GitHub", url: "https://github.com" }] }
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
  if (value !== undefined) button.dataset.value = value;
  return button;
}

function formatCreatedAt(isoTimestamp) {
  return `Created ${new Intl.DateTimeFormat(undefined, { month: "short", day: "numeric" }).format(new Date(isoTimestamp))}`;
}

function formatClosedAt(isoTimestamp) {
  const elapsedMinutes = Math.floor((Date.now() - new Date(isoTimestamp).getTime()) / 60000);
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
    restored: result.recovery?.hasChanges ? "Valid saved data recovered" : "Saved data restored",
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
  if (automaticSavingEnabled) updateStorageStatus(storageManager.save(workspaceManager, tabManager));
}

function renderWorkspaceSwitcher() {
  const workspaces = workspaceManager.getAllWorkspaces();
  workspaceSwitcher.replaceChildren();
  if (!workspaces.length) {
    workspaceSwitcher.append(createElement("p", "workspace-tab-empty", "Create a workspace to begin."));
    return;
  }

  workspaces.forEach((workspace) => {
    const button = createButton("", "switch-workspace", workspace.id, "workspace-switcher-button");
    const isActive = workspace.id === workspaceManager.activeWorkspaceId;
    button.classList.toggle("is-active", isActive);
    button.setAttribute("role", "tab");
    button.setAttribute("aria-selected", String(isActive));
    button.append(document.createTextNode(workspace.name), createElement("span", "workspace-switcher-count", String(workspace.tabs.length)));
    workspaceSwitcher.append(button);
  });
}

function createTabItem(tab, activeTabId) {
  const item = createElement("li", "tab-item");
  const isActive = tab.id === activeTabId;
  item.classList.toggle("is-active-tab", isActive);
  const selectButton = createButton("", "switch-tab", tab.id, "tab-select");
  selectButton.setAttribute("aria-pressed", String(isActive));
  selectButton.append(createElement("strong", "", tab.title), createElement("small", "", tab.url));
  item.append(selectButton);
  if (isActive) item.append(createElement("span", "tab-active-label", "SELECTED"));
  item.append(createButton("Open", "open-tab", tab.id, "button button-secondary"));
  return item;
}

function renderActiveWorkspace() {
  activeWorkspacePanel.replaceChildren();
  const workspace = workspaceManager.getActiveWorkspace();
  if (!workspace) {
    activeWorkspacePanel.append(createElement("p", "workspace-tab-empty", "No workspace is selected. Create one to add tabs."));
    return;
  }

  const form = createElement("form", "tab-form");
  form.id = "tab-form";
  const titleInput = createElement("input", "text-input");
  titleInput.name = "tabTitle";
  titleInput.placeholder = "Tab title (optional)";
  titleInput.setAttribute("aria-label", "Tab title (optional)");
  titleInput.maxLength = 80;
  const urlInput = createElement("input", "text-input");
  urlInput.name = "tabUrl";
  urlInput.type = "url";
  urlInput.placeholder = "https://example.com";
  urlInput.setAttribute("aria-label", "Tab URL");
  urlInput.required = true;
  const addButton = createElement("button", "button button-primary", "Add tab");
  addButton.type = "submit";
  form.append(titleInput, urlInput, addButton, createElement("p", "tab-form-message"));
  activeWorkspacePanel.append(form);

  if (!workspace.tabs.length) {
    activeWorkspacePanel.append(createElement("p", "workspace-tab-empty", "This workspace has no tabs yet. Add a valid URL to begin."));
    return;
  }

  const tabList = createElement("ul", "tab-list");
  workspace.tabs.forEach((tab) => tabList.append(createTabItem(tab, workspace.activeTabId)));
  activeWorkspacePanel.append(tabList);
}

function renderRecentlyClosedPopover() {
  recentlyClosedPopover.replaceChildren();
  const count = tabManager.getRecentlyClosedCount();
  recentlyClosedCount.textContent = String(count);
  const latestEntry = tabManager.recentlyClosedManager.peekLatest();
  if (!latestEntry) {
    recentlyClosedPopover.append(createElement("p", "recent-popover-title", "RECENTLY CLOSED"), createElement("p", "recent-empty", "No recently closed tabs. Closing a selected tab will push it onto the Stack."));
    return;
  }

  const tab = latestEntry.tab;
  const content = createElement("div", "recent-top-tab");
  const url = createElement("a", "", tab.url);
  url.href = tab.url;
  url.target = "_blank";
  url.rel = "noreferrer";
  content.append(createElement("p", "recent-popover-title", "STACK TOP — PEEK"), createElement("strong", "", tab.title), url, createElement("small", "", `${latestEntry.originalWorkspaceName} · ${formatClosedAt(latestEntry.closedAt)}`));
  const actions = createElement("div", "recent-top-actions");
  actions.append(createButton("Restore top tab", "restore-latest", undefined, "button button-primary"));
  recentlyClosedPopover.append(content, actions);
}

function renderWorkspaceData() {
  const workspace = workspaceManager.getActiveWorkspace();
  renderWorkspaceSwitcher();
  activeWorkspaceTitle.textContent = workspace?.name ?? "No workspace";
  activeWorkspaceSummary.textContent = workspace ? `${workspace.tabs.length} tab${workspace.tabs.length === 1 ? "" : "s"} · ${formatCreatedAt(workspace.createdAt)}` : "Create a workspace to organize your tabs.";
  renameWorkspaceButton.disabled = !workspace;
  deleteWorkspaceButton.disabled = !workspace;
  closeSelectedTabButton.disabled = !tabManager.getActiveTab();
  renderActiveWorkspace();
  renderRecentlyClosedPopover();
  renderLiveDsaVisualization();
}

function switchWorkspace(workspaceId) {
  const workspace = workspaceManager.getWorkspace(workspaceId);
  if (!workspace || !workspaceManager.setActiveWorkspace(workspaceId)) return;
  renderWorkspaceData();
  saveApplicationState();
  announce(`${workspace.name} is now the active workspace.`);
}

function renameActiveWorkspace() {
  const workspace = workspaceManager.getActiveWorkspace();
  if (!workspace) return;
  const name = window.prompt("Rename workspace", workspace.name);
  if (name === null) return;
  try {
    workspaceManager.renameWorkspace(workspace.id, name);
    renderWorkspaceData();
    saveApplicationState();
    announce(`Workspace renamed to ${workspaceManager.getActiveWorkspace().name}.`);
  } catch (error) {
    window.alert(error.message);
  }
}

function deleteActiveWorkspace() {
  const workspace = workspaceManager.getActiveWorkspace();
  if (!workspace || !window.confirm(`Delete “${workspace.name}”?`)) return;
  const activeWorkspaceWithTabs = workspace.tabs.length > 0;
  if (activeWorkspaceWithTabs && !window.confirm(`“${workspace.name}” contains ${workspace.tabs.length} tab${workspace.tabs.length === 1 ? "" : "s"}. Delete it and its tabs?`)) return;
  const result = tabManager.deleteWorkspace(workspace.id, { confirmActiveWithTabs: activeWorkspaceWithTabs });
  if (result.deleted) {
    renderWorkspaceData();
    saveApplicationState();
    announce(`${workspace.name} was deleted.`);
  }
}

function closeSelectedTab() {
  const tab = tabManager.getActiveTab();
  if (!tab) return;
  const closedTab = tabManager.closeTab(tab.id);
  if (closedTab) {
    renderWorkspaceData();
    saveApplicationState();
    announce(`${closedTab.title} was closed and pushed onto Recently Closed.`);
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
  if (result.restoredToOriginalWorkspace) {
    announce(`${result.tab.title} was restored to ${result.workspace.name}.`);
  } else {
    announce(`${result.tab.title} was restored to ${result.workspace.name} because its original workspace no longer exists.`);
  }
}

function restoreLatestTab() {
  // TabManager previews with Stack.peek() and restores with Stack.pop().
  const result = tabManager.restoreRecentlyClosedTab();
  if (result.requiresDuplicateDecision) {
    showDuplicateWarning({ type: "restore" }, result.duplicateMatches);
    return;
  }
  reportRestoration(result);
}

function renderLiveDsaVisualization(highlightedUrl) {
  const duplicateIndex = tabManager.duplicateDetector.urlIndex;
  const bucketSnapshot = duplicateIndex.getBucketSnapshot();
  const latestEntry = tabManager.recentlyClosedManager.peekLatest();
  const activeWorkspace = workspaceManager.getActiveWorkspace();

  liveDsaContext.textContent = `Active workspace: ${activeWorkspace?.name ?? "none"}. The duplicate index is global across all workspaces.`;
  liveHashEntryCount.textContent = String(duplicateIndex.size());
  liveHashBucketCount.textContent = String(bucketSnapshot.length);
  liveHashBucketGrid.replaceChildren();
  bucketSnapshot.forEach((bucket) => {
    const bucketElement = createElement("div", "visualizer-bucket");
    bucketElement.classList.toggle("is-highlighted", bucket.entries.some((entry) => entry.key === highlightedUrl));
    const bucketLabel = createElement("span", "bucket-label", `BUCKET ${bucket.index}`);
    const chain = createElement("div", "bucket-chain live-url-chain");
    if (!bucket.entries.length) {
      chain.append(createElement("span", "bucket-empty", "empty"));
    } else {
      bucket.entries.forEach((entry, index) => {
        if (index > 0) chain.append(createElement("span", "bucket-arrow", "→ collision"));
        const urlEntry = createElement("div", "live-url-entry");
        urlEntry.append(createElement("strong", "", entry.key));
        entry.value.forEach((match) => {
          urlEntry.append(createElement("span", "live-url-reference", `${match.workspace.name} · ${match.tab.title}`));
        });
        chain.append(urlEntry);
      });
    }
    bucketElement.append(bucketLabel, chain);
    liveHashBucketGrid.append(bucketElement);
  });

  const stackEntries = tabManager.recentlyClosedManager.getEntries();
  liveStackSize.textContent = String(stackEntries.length);
  liveStackTop.textContent = latestEntry ? latestEntry.tab.title : "Empty";
  liveStackVisual.replaceChildren(createElement("span", "stack-top-label", "TOP — most recently closed"));
  if (!stackEntries.length) {
    liveStackVisual.append(createElement("p", "stack-empty-copy", "The Stack is empty. Closing a tab pushes it here."));
  } else {
    stackEntries.forEach((entry, index) => {
      const item = createElement("div", "stack-visual-item live-stack-item");
      item.classList.toggle("is-top", index === 0);
      item.append(createElement("strong", "", index === 0 ? `TOP · ${entry.tab.title}` : entry.tab.title), createElement("small", "", entry.tab.url), createElement("small", "", entry.originalWorkspaceName));
      liveStackVisual.append(item);
    });
  }
  liveStackVisual.append(createElement("span", "stack-bottom-label", "BOTTOM — earliest closed"), createElement("div", "stack-base-line"));
}

document.querySelectorAll("[data-open-workspace-dialog]").forEach((button) => button.addEventListener("click", () => {
  workspaceDialog.showModal();
  workspaceNameInput.focus();
}));
document.querySelectorAll("[data-close-workspace-dialog]").forEach((button) => button.addEventListener("click", () => workspaceDialog.close()));
workspaceDialog.addEventListener("click", (event) => { if (event.target === workspaceDialog) workspaceDialog.close(); });

workspaceForm.addEventListener("submit", (event) => {
  event.preventDefault();
  const name = workspaceNameInput.value.trim();
  if (!name) return;
  const workspace = workspaceManager.createWorkspace(name);
  workspaceManager.setActiveWorkspace(workspace.id);
  workspaceForm.reset();
  workspaceDialog.close();
  renderWorkspaceData();
  saveApplicationState();
  announce(`${workspace.name} was created and is now active.`);
});

workspaceSwitcher.addEventListener("click", (event) => {
  const button = event.target.closest('[data-action="switch-workspace"]');
  if (button) switchWorkspace(button.dataset.value);
});
renameWorkspaceButton.addEventListener("click", renameActiveWorkspace);
deleteWorkspaceButton.addEventListener("click", deleteActiveWorkspace);
closeSelectedTabButton.addEventListener("click", closeSelectedTab);

activeWorkspacePanel.addEventListener("click", (event) => {
  const button = event.target.closest("[data-action]");
  if (!button) return;
  if (button.dataset.action === "switch-tab" && tabManager.switchTab(button.dataset.value)) {
    renderWorkspaceData();
    saveApplicationState();
    announce("Selected tab changed.");
  }
  if (button.dataset.action === "open-tab") {
    const tab = tabManager.getTabs().find((candidate) => candidate.id === button.dataset.value);
    if (tab) window.open(tab.url, "_blank", "noopener,noreferrer");
  }
});

activeWorkspacePanel.addEventListener("submit", (event) => {
  if (event.target.id !== "tab-form") return;
  event.preventDefault();
  const form = event.target;
  const feedback = form.querySelector(".tab-form-message");
  const request = { title: form.elements.tabTitle.value, url: form.elements.tabUrl.value };
  try {
    const duplicateMatches = tabManager.getDuplicateMatches(request.url);
    if (duplicateMatches.length) showDuplicateWarning({ type: "add", request }, duplicateMatches);
    else addTabToActiveWorkspace(request);
  } catch (error) {
    feedback.textContent = error.message;
  }
});

recentlyClosedToggle.addEventListener("click", () => {
  const isOpen = !recentlyClosedPopover.hidden;
  recentlyClosedPopover.hidden = isOpen;
  recentlyClosedToggle.setAttribute("aria-expanded", String(!isOpen));
  if (!isOpen) renderRecentlyClosedPopover();
});
recentlyClosedPopover.addEventListener("click", (event) => {
  if (event.target.closest('[data-action="restore-latest"]')) restoreLatestTab();
});

duplicateDialog.addEventListener("click", (event) => {
  if (event.target === duplicateDialog) closeDuplicateWarning();
  const button = event.target.closest("[data-duplicate-action]");
  if (!button) return;
  if (button.dataset.duplicateAction === "cancel") {
    const type = pendingDuplicateOperation?.operation.type;
    closeDuplicateWarning();
    announce(type === "restore" ? "Tab restoration was cancelled." : "Duplicate tab was not added.");
  }
  if (button.dataset.duplicateAction === "open-anyway" && pendingDuplicateOperation) {
    const { operation } = pendingDuplicateOperation;
    closeDuplicateWarning();
    if (operation.type === "add") addTabToActiveWorkspace(operation.request);
    if (operation.type === "restore") reportRestoration(tabManager.restoreRecentlyClosedTab(undefined, { allowDuplicate: true }));
  }
  if (button.dataset.duplicateAction === "switch" && pendingDuplicateOperation) {
    const existingMatch = pendingDuplicateOperation.matches[0];
    closeDuplicateWarning();
    workspaceManager.setActiveWorkspace(existingMatch.workspaceId);
    tabManager.switchTab(existingMatch.tabId);
    renderWorkspaceData();
    saveApplicationState();
    announce(`Switched to ${existingMatch.tabTitle} in ${existingMatch.workspaceName}.`);
  }
});

document.querySelector("#open-dsa-dialog").addEventListener("click", () => {
  renderLiveDsaVisualization();
  dsaDialog.showModal();
});
document.querySelector("[data-close-dsa-dialog]").addEventListener("click", () => dsaDialog.close());
dsaDialog.addEventListener("click", (event) => { if (event.target === dsaDialog) dsaDialog.close(); });

liveHashLookupForm.addEventListener("submit", (event) => {
  event.preventDefault();
  const normalizedUrl = normalizeUrl(liveHashUrlInput.value);
  if (!normalizedUrl) {
    liveHashProcess.textContent = "Enter a valid HTTP or HTTPS URL to inspect the live duplicate index.";
    renderLiveDsaVisualization();
    return;
  }
  const hashDetails = tabManager.duplicateDetector.urlIndex.getHashDetails(normalizedUrl);
  const matches = tabManager.getDuplicateMatches(normalizedUrl);
  liveHashProcess.textContent = `${normalizedUrl} → hash ${hashDetails.hash} → bucket ${hashDetails.bucketIndex}. ${matches.length ? `${matches.length} open tab reference${matches.length === 1 ? "" : "s"} found.` : "No open tab uses this normalized URL."}`;
  renderLiveDsaVisualization(normalizedUrl);
});

storageRecoveryButton.addEventListener("click", () => {
  if (!window.confirm("Reset saved TabFlow data? The corrupted or incompatible saved data will be removed.")) return;
  const result = storageManager.clear();
  updateStorageStatus(result);
  if (result.status === "cleared") window.location.reload();
});

if (restoreResult.status !== "restored") createSeedData();
renderWorkspaceData();
updateStorageStatus(restoreResult);
if (restoreResult.status === "missing" || restoreResult.recovery?.hasChanges) saveApplicationState();
