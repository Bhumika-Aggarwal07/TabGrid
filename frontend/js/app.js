const byId = (id) => document.querySelector(id);
const workspaceDialog = byId("#workspace-dialog"), workspaceForm = byId("#workspace-form"), workspaceName = byId("#workspace-name"), switcher = byId("#workspace-switcher"), panel = byId("#active-workspace-panel"), title = byId("#active-workspace-title"), summary = byId("#active-workspace-summary"), recent = byId("#recently-closed-popover"), recentCount = byId("#recently-closed-count"), duplicateDialog = byId("#duplicate-dialog"), reminderDialog = byId("#reminder-dialog"), reminderForm = byId("#reminder-form"), reminderDeadline = byId("#reminder-deadline"), reminderTabLabel = byId("#reminder-tab-label"), reminderMessage = byId("#reminder-form-message"), reminderPanel = byId("#reminder-panel"), dsaDialog = byId("#dsa-dialog");
let state, pendingDuplicate, pendingDuplicateMatch, reminderTab;
const html = (value) => String(value ?? "").replace(/[&<>"]/g, (character) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[character]);
const current = () => state?.workspaces?.find((workspace) => workspace.id === state.activeWorkspaceId);
const date = (value) => new Date(value).toLocaleString([], { dateStyle: "medium", timeStyle: "short" });
// Allows the UI to work both from the Java server and VS Code Live Server.
const apiBase = location.port === "8080" ? "/api" : "http://localhost:8080/api";

async function api(path, method = "GET", body) {
  let response;
  try {
    response = await fetch(`${apiBase}${path}`, { method, headers: body ? { "Content-Type": "application/json" } : undefined, body: body ? JSON.stringify(body) : undefined });
  } catch {
    throw new Error("Cannot reach the Java backend at http://localhost:8080. Run .\\backend\\Start-TabGrid.ps1 from the project root, then refresh this page.");
  }

  let result;
  try {
    result = await response.json();
  } catch {
    throw new Error("The Java backend returned an invalid response. Restart it with .\\backend\\Start-TabGrid.ps1.");
  }
  if (!response.ok) { const error = new Error(result.error || "Request failed."); error.result = result; throw error; }
  state = result; render(); return result;
}

function render() {
  const workspace = current();
  byId("#storage-status-label").textContent = "Java backend connected";
  switcher.innerHTML = state.workspaces.map((item) => `<button type="button" class="workspace-switcher-button ${item.id === state.activeWorkspaceId ? "is-active" : ""}" data-action="switch" data-id="${item.id}">${html(item.name)} <span class="workspace-switcher-count">${item.tabs.length}</span></button>`).join("");
  title.textContent = workspace?.name ?? "No workspace";
  summary.textContent = workspace ? `${workspace.tabs.length} open tabs. Each workspace has its own Java CustomStack.` : "Create a workspace to start.";
  byId("#rename-active-workspace").disabled = !workspace; byId("#delete-active-workspace").disabled = !workspace;
  renderTabs(workspace); renderRecent(workspace); renderReminders(); renderDsa(workspace);
}

function renderTabs(workspace) {
  if (!workspace) { panel.innerHTML = `<div class="empty-state"><h2>Create a workspace</h2><p>Use New workspace to begin.</p></div>`; return; }
  const tabs = workspace.tabs.map((tab) => `<li class="tab-item ${tab.id === workspace.activeTabId ? "is-active-tab" : ""}"><button type="button" class="tab-select" data-action="select" data-id="${tab.id}"><strong>${html(tab.title)}</strong><small>${html(tab.url)}</small></button>${tab.id === workspace.activeTabId ? `<span class="tab-active-label">SELECTED</span>` : ""}<button class="button button-secondary" type="button" data-action="reminder" data-id="${tab.id}">Set reminder</button><button class="button button-danger" type="button" data-action="close" data-id="${tab.id}">Close</button></li>`).join("");
  panel.innerHTML = `<section class="workspace-tabs-panel"><div class="panel-heading"><div><p class="eyebrow">OPEN TABS</p><h2>Workspace tabs</h2></div></div><form id="tab-form" class="tab-form"><input class="text-input" id="tab-title" placeholder="Optional title" maxlength="80"><input class="text-input" id="tab-url" type="url" placeholder="https://example.com" required><button class="button button-primary" type="submit">Add tab</button></form><p class="tab-form-message" id="tab-form-message"></p>${tabs ? `<ul class="tab-list">${tabs}</ul>` : `<div class="empty-state"><h3>No tabs yet</h3><p>Add an HTTP(S) URL to demonstrate the global Java HashMap.</p></div>`}</section>`;
}

function renderRecent(workspace) {
  recentCount.textContent = state.recent?.size ?? 0;
  const top = state.recent?.top;
  recent.innerHTML = top ? `<p class="recently-closed-label">TOP OF THIS WORKSPACE STACK</p><strong>${html(top.tab.title)}</strong><small>${html(top.tab.url)}</small><p>Closed from ${html(top.originalWorkspaceName)}.</p><button class="button button-primary" type="button" data-action="restore" data-id="${workspace.id}">Restore top with pop()</button>` : `<p class="recently-closed-empty">This workspace Stack is empty.</p>`;
}

function renderReminders() {
  const pending = state.heap ?? [], due = state.dueReminders ?? [];
  const row = (item, root, dueItem) => `<li class="reminder-item ${root ? "reminder-root" : ""}"><div><strong>${root ? "ROOT - " : ""}${html(item.title)}</strong><small>${date(item.deadline)} · ${html(item.workspaceName)}</small></div><button class="button button-danger" type="button" data-action="dismiss" data-id="${item.id}">${dueItem ? "Dismiss" : "Cancel"}</button></li>`;
  reminderPanel.innerHTML = `<div class="panel-heading"><div><p class="eyebrow">GLOBAL CUSTOM MIN HEAP</p><h2>Deadline reminders</h2><p>The heap root is always the earliest deadline.</p></div></div><ul class="reminder-list">${pending.length ? pending.map((item, index) => row(item, index === 0, false)).join("") : `<li class="recently-closed-empty">No pending reminders. Set one from an open tab.</li>`}</ul>${due.length ? `<p class="eyebrow">DUE NOW</p><ul class="reminder-list">${due.map((item) => row(item, false, true)).join("")}</ul>` : ""}`;
}

function renderDsa(workspace) {
  const map = state.hashMap ?? { size: 0, bucketCount: 0, buckets: [] };
  byId("#live-hashmap-entry-count").textContent = map.size; byId("#live-hashmap-bucket-count").textContent = map.bucketCount;
  byId("#live-dsa-context").textContent = `Global Java CustomHashMap. Active workspace: ${workspace?.name ?? "none"}.`;
  byId("#live-hashmap-process").textContent = "Normalized URL key -> bucket -> chained tab references. This data comes from the backend inspection endpoint.";
  byId("#live-hashmap-bucket-grid").innerHTML = map.buckets.map((chain, index) => `<article class="hash-bucket ${chain.length > 1 ? "has-collision" : ""}"><strong>Bucket ${index}</strong>${chain.length ? chain.map((entry) => `<div class="hash-entry"><code>${html(entry.key)}</code><small>${entry.references.map((ref) => `${html(ref.tabTitle)} · ${html(ref.workspaceName)}`).join("<br>")}</small></div>`).join("") : `<small>Empty</small>`}</article>`).join("");
  const stack = [...(state.recent?.entriesBottomToTop ?? [])].reverse();
  byId("#live-stack-size").textContent = stack.length; byId("#live-stack-top").textContent = stack[0]?.tab.title ?? "Empty";
  byId("#live-stack-visual").innerHTML = stack.length ? stack.map((entry, index) => `<div class="stack-item ${index === 0 ? "stack-top" : ""}">${index === 0 ? "TOP · " : ""}${html(entry.tab.title)}<small>${html(entry.tab.url)}</small></div>`).join("") + `<p class="stack-bottom-label">BOTTOM</p>` : `<p class="recently-closed-empty">Empty Stack</p>`;
  const heap = state.heap ?? [];
  byId("#live-heap-size").textContent = heap.length; byId("#live-heap-root").textContent = heap[0]?.title ?? "Empty";
  byId("#live-heap-array").innerHTML = heap.length ? heap.map((item, index) => `<span class="heap-array-item ${index === 0 ? "heap-root" : ""}">[${index}] ${html(item.title)}</span>`).join("") : `<span class="recently-closed-empty">Empty heap</span>`;
  byId("#live-heap-tree").innerHTML = heap.length ? heap.map((item, index) => `<div class="heap-node ${index === 0 ? "heap-root" : ""}"><strong>${index === 0 ? "ROOT · " : ""}${html(item.title)}</strong><small>index ${index}${index ? ` · parent ${Math.floor((index - 1) / 2)}` : " · earliest deadline"}</small></div>`).join("") : `<p class="recently-closed-empty">No pending deadlines.</p>`;
}

function showDuplicate(match) { pendingDuplicateMatch = match; byId("#duplicate-tab-title").textContent = match.tabTitle; byId("#duplicate-workspace-name").textContent = match.workspaceName; byId("#duplicate-existing-url").textContent = match.url; byId("#duplicate-existing-url").href = match.url; byId("#duplicate-match-count").textContent = "Found through the global Java CustomHashMap."; duplicateDialog.showModal(); }

document.addEventListener("submit", async (event) => {
  event.preventDefault();
  try {
    if (event.target.id === "workspace-form") { await api("/workspaces", "POST", { name: workspaceName.value }); workspaceForm.reset(); workspaceDialog.close(); }
    if (event.target.id === "tab-form") { pendingDuplicate = { title: byId("#tab-title").value, url: byId("#tab-url").value }; try { await api("/tabs", "POST", { ...pendingDuplicate, allowDuplicate: false }); event.target.reset(); } catch (error) { if (error.result?.code === "duplicate") showDuplicate(error.result.matches[0]); else byId("#tab-form-message").textContent = error.message; } }
    if (event.target.id === "reminder-form") { await api("/reminders", "POST", { tabId: reminderTab.id, title: byId("#reminder-title").value, deadline: Date.parse(reminderDeadline.value) }); reminderDialog.close(); }
  } catch (error) { reminderMessage.textContent = error.message; }
});

document.addEventListener("click", async (event) => {
  const button = event.target.closest("button"); if (!button) return;
  try {
    if (button.matches("[data-open-workspace-dialog]")) { workspaceDialog.showModal(); workspaceName.focus(); }
    else if (button.matches("[data-close-workspace-dialog]")) workspaceDialog.close();
    else if (button.matches("[data-close-reminder-dialog]")) reminderDialog.close();
    else if (button.matches("[data-close-dsa-dialog]")) dsaDialog.close();
    else if (button.id === "open-dsa-dialog") dsaDialog.showModal();
    else if (button.id === "rename-active-workspace") { const workspace = current(), name = prompt("Workspace name", workspace.name); if (name) await api(`/workspaces/${workspace.id}/rename`, "POST", { name }); }
    else if (button.id === "delete-active-workspace") { const workspace = current(); if (confirm(`Delete ${workspace.name}? Its archived Stack history and reminders are retained.`)) await api(`/workspaces/${workspace.id}`, "DELETE"); }
    else if (button.id === "close-selected-tab") { const tab = current()?.tabs.find((item) => item.id === current().activeTabId); if (tab) await api(`/tabs/${tab.id}`, "DELETE"); }
    else if (button.id === "recently-closed-toggle") { recent.hidden = !recent.hidden; button.setAttribute("aria-expanded", String(!recent.hidden)); }
    else if (button.dataset.duplicateAction === "cancel") { duplicateDialog.close(); pendingDuplicate = undefined; pendingDuplicateMatch = undefined; }
    else if (button.dataset.duplicateAction === "open-anyway") { await api("/tabs", "POST", { ...pendingDuplicate, allowDuplicate: true }); duplicateDialog.close(); }
    else if (button.dataset.duplicateAction === "switch") { if (pendingDuplicateMatch) { await api(`/workspaces/${pendingDuplicateMatch.workspaceId}/activate`, "POST", {}); await api(`/tabs/${pendingDuplicateMatch.tabId}/select`, "POST", {}); } duplicateDialog.close(); }
    else if (button.dataset.action === "switch") await api(`/workspaces/${button.dataset.id}/activate`, "POST", {});
    else if (button.dataset.action === "select") await api(`/tabs/${button.dataset.id}/select`, "POST", {});
    else if (button.dataset.action === "close") await api(`/tabs/${button.dataset.id}`, "DELETE");
    else if (button.dataset.action === "restore") await api(`/recent/${button.dataset.id}/restore`, "POST", {});
    else if (button.dataset.action === "reminder") { reminderTab = current().tabs.find((tab) => tab.id === button.dataset.id); reminderTabLabel.textContent = `${reminderTab.title} · ${reminderTab.url}`; byId("#reminder-title").value = reminderTab.title; reminderMessage.textContent = ""; reminderDialog.showModal(); }
    else if (button.dataset.action === "dismiss") await api(`/reminders/${button.dataset.id}`, "DELETE");
  } catch (error) { alert(error.message); }
});

api("/state").catch((error) => { panel.innerHTML = `<div class="empty-state"><h2>Java backend unavailable</h2><p>${html(error.message)}</p></div>`; });
setInterval(() => api("/state").catch(() => {}), 30000);
