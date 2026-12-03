package com.tabflow.persistence;

import com.tabflow.model.ClosedTab;
import com.tabflow.model.Reminder;
import com.tabflow.model.Tab;
import com.tabflow.model.Workspace;
import com.tabflow.service.TabFlowService;
import java.io.IOException;
import java.nio.charset.StandardCharsets;
import java.nio.file.Files;
import java.nio.file.Path;
import java.util.ArrayList;
import java.util.List;
import org.json.JSONArray;
import org.json.JSONObject;

/** JSON-file persistence; custom DSA internals are reconstructed on startup. */
public final class StateStore {
    private final Path stateFile;
    public StateStore(Path stateFile) { this.stateFile = stateFile; }

    public boolean loadInto(TabFlowService service) {
        if (!Files.exists(stateFile)) return false;
        try {
            JSONObject state = new JSONObject(Files.readString(stateFile, StandardCharsets.UTF_8));
            service.hydrate(readWorkspaces(state.optJSONArray("workspaces")), state.optString("activeWorkspaceId", null), readReminders(state.optJSONArray("pendingReminders")), readReminders(state.optJSONArray("dueReminders")), readArchived(state.optJSONArray("archivedWorkspaces")));
            return true;
        } catch (Exception error) { System.err.println("Could not load saved TabGrid state: " + error.getMessage()); return false; }
    }

    public void save(TabFlowService service) throws IOException {
        JSONObject state = new JSONObject().put("version", 1).put("activeWorkspaceId", service.activeWorkspaceId());
        JSONArray workspaces = new JSONArray(); for (Workspace workspace : service.workspaces()) workspaces.put(toJson(workspace)); state.put("workspaces", workspaces);
        state.put("pendingReminders", toJsonReminders(service.reminders().snapshot()));
        state.put("dueReminders", toJsonReminders(service.dueReminders()));
        JSONArray archived = new JSONArray(); for (TabFlowService.ArchivedWorkspace item : service.archivedWorkspaces()) archived.put(new JSONObject().put("workspaceId", item.workspaceId()).put("workspaceName", item.workspaceName()).put("history", toJsonClosedTabs(item.recentlyClosedHistory()))); state.put("archivedWorkspaces", archived);
        Files.createDirectories(stateFile.getParent()); Files.writeString(stateFile, state.toString(2), StandardCharsets.UTF_8);
    }

    private static List<Workspace> readWorkspaces(JSONArray values) {
        List<Workspace> result = new ArrayList<>(); if (values == null) return result;
        for (Object item : values) { JSONObject value = (JSONObject) item; Workspace workspace = new Workspace(value.getString("id"), value.getString("name"), value.getLong("createdAt")); JSONArray tabs = value.optJSONArray("tabs"); if (tabs != null) for (Object tabValue : tabs) workspace.addTab(readTab((JSONObject) tabValue)); String activeTabId = value.optString("activeTabId", null); if (activeTabId != null && workspace.tabs().stream().anyMatch(tab -> tab.id().equals(activeTabId))) workspace.selectTab(activeTabId); JSONArray history = value.optJSONArray("recentlyClosed"); if (history != null) for (Object closedValue : history) workspace.recentlyClosed().push(readClosedTab((JSONObject) closedValue)); result.add(workspace); }
        return result;
    }
    private static List<Reminder> readReminders(JSONArray values) { List<Reminder> result = new ArrayList<>(); if (values != null) for (Object item : values) { JSONObject value = (JSONObject) item; result.add(new Reminder(value.getString("id"), value.getString("tabId"), value.getString("title"), value.getString("url"), value.getString("workspaceId"), value.getString("workspaceName"), value.getLong("deadline"), value.getLong("createdAt"))); } return result; }
    private static List<TabFlowService.ArchivedWorkspace> readArchived(JSONArray values) { List<TabFlowService.ArchivedWorkspace> result = new ArrayList<>(); if (values != null) for (Object item : values) { JSONObject value = (JSONObject) item; List<ClosedTab> history = new ArrayList<>(); JSONArray historyValues = value.optJSONArray("history"); if (historyValues != null) for (Object closed : historyValues) history.add(readClosedTab((JSONObject) closed)); result.add(new TabFlowService.ArchivedWorkspace(value.getString("workspaceId"), value.getString("workspaceName"), history)); } return result; }
    private static JSONObject toJson(Workspace workspace) { JSONObject value = new JSONObject().put("id", workspace.id()).put("name", workspace.name()).put("createdAt", workspace.createdAtEpochMillis()).put("activeTabId", workspace.activeTabId()); JSONArray tabs = new JSONArray(); for (Tab tab : workspace.tabs()) tabs.put(toJson(tab)); value.put("tabs", tabs).put("recentlyClosed", toJsonClosedTabs(workspace.recentlyClosed().snapshotBottomToTop())); return value; }
    private static JSONObject toJson(Tab tab) { return new JSONObject().put("id", tab.id()).put("title", tab.title()).put("url", tab.url()).put("createdAt", tab.createdAtEpochMillis()); }
    private static JSONArray toJsonClosedTabs(List<ClosedTab> values) { JSONArray result = new JSONArray(); for (ClosedTab value : values) result.put(new JSONObject().put("tab", toJson(value.tab())).put("originalWorkspaceId", value.originalWorkspaceId()).put("originalWorkspaceName", value.originalWorkspaceName()).put("closedAt", value.closedAtEpochMillis())); return result; }
    private static JSONArray toJsonReminders(List<Reminder> values) { JSONArray result = new JSONArray(); for (Reminder value : values) result.put(toJson(value)); return result; }
    private static JSONObject toJson(Reminder value) { return new JSONObject().put("id", value.id()).put("tabId", value.tabId()).put("title", value.title()).put("url", value.url()).put("workspaceId", value.workspaceId()).put("workspaceName", value.workspaceName()).put("deadline", value.deadlineEpochMillis()).put("createdAt", value.createdAtEpochMillis()); }
    private static Tab readTab(JSONObject value) { return new Tab(value.getString("id"), value.getString("title"), value.getString("url"), value.getLong("createdAt")); }
    private static ClosedTab readClosedTab(JSONObject value) { return new ClosedTab(readTab(value.getJSONObject("tab")), value.getString("originalWorkspaceId"), value.getString("originalWorkspaceName"), value.getLong("closedAt")); }
}
