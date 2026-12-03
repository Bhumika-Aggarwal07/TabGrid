package com.tabflow.service;

import com.tabflow.dsa.CustomHashMap;
import com.tabflow.dsa.CustomMinHeap;
import com.tabflow.model.ClosedTab;
import com.tabflow.model.Reminder;
import com.tabflow.model.Tab;
import com.tabflow.model.Workspace;
import java.net.URI;
import java.util.ArrayList;
import java.util.List;
import java.util.UUID;

/** Application state and business logic. The three custom structures are the
 * only structures used for duplicate lookup, recently closed history, and
 * deadline priority respectively. */
public final class TabFlowService {
    private final List<Workspace> workspaces = new ArrayList<>();
    private final CustomHashMap<String, List<TabReference>> duplicateIndex = new CustomHashMap<>();
    private final CustomMinHeap<Reminder> reminders = new CustomMinHeap<>();
    private final List<Reminder> dueReminders = new ArrayList<>();
    private final List<ArchivedWorkspace> archivedWorkspaces = new ArrayList<>();
    private String activeWorkspaceId;

    public Workspace createWorkspace(String name) {
        Workspace workspace = new Workspace(newId("workspace"), requireText(name, "Workspace name"), System.currentTimeMillis());
        workspaces.add(workspace);
        activeWorkspaceId = workspace.id();
        return workspace;
    }

    public List<Workspace> workspaces() { return List.copyOf(workspaces); }
    public Workspace activeWorkspace() { return findWorkspace(activeWorkspaceId); }
    public String activeWorkspaceId() { return activeWorkspaceId; }
    public CustomHashMap<String, List<TabReference>> duplicateIndex() { return duplicateIndex; }
    public CustomMinHeap<Reminder> reminders() { return reminders; }
    public List<Reminder> dueReminders() { return List.copyOf(dueReminders); }
    public List<ArchivedWorkspace> archivedWorkspaces() { return List.copyOf(archivedWorkspaces); }

    public Workspace activateWorkspace(String workspaceId) {
        Workspace workspace = requireWorkspace(workspaceId);
        activeWorkspaceId = workspace.id();
        return workspace;
    }

    public Workspace renameWorkspace(String workspaceId, String name) {
        Workspace workspace = requireWorkspace(workspaceId);
        workspace.rename(name);
        return workspace;
    }

    /** Deletion deliberately leaves reminders intact. Closed history is returned
     * to the caller/persistence layer as archived data instead of discarded. */
    public ArchivedWorkspace deleteWorkspace(String workspaceId) {
        Workspace workspace = requireWorkspace(workspaceId);
        for (Tab tab : workspace.tabs()) removeFromDuplicateIndex(workspace.id(), tab.id(), tab.url());
        workspaces.remove(workspace);
        if (workspace.id().equals(activeWorkspaceId)) activeWorkspaceId = workspaces.isEmpty() ? null : workspaces.getFirst().id();
        ArchivedWorkspace archived = new ArchivedWorkspace(workspace.id(), workspace.name(), workspace.recentlyClosed().snapshotBottomToTop());
        archivedWorkspaces.add(archived);
        return archived;
    }

    public Tab addTab(String title, String url, boolean allowDuplicate) {
        Workspace workspace = requireActiveWorkspace();
        String normalizedUrl = normalizeUrl(url);
        List<TabReference> matches = duplicateIndex.get(normalizedUrl);
        if (!allowDuplicate && matches != null && !matches.isEmpty()) throw new DuplicateUrlException(matches);
        Tab tab = new Tab(newId("tab"), blankToDefault(title, hostFor(normalizedUrl)), normalizedUrl, System.currentTimeMillis());
        workspace.addTab(tab);
        addToDuplicateIndex(workspace, tab);
        return tab;
    }

    public Tab selectTab(String tabId) {
        for (Workspace workspace : workspaces) {
            for (Tab tab : workspace.tabs()) {
                if (tab.id().equals(tabId)) {
                    activeWorkspaceId = workspace.id();
                    workspace.selectTab(tabId);
                    return tab;
                }
            }
        }
        throw new NotFoundException("Tab not found.");
    }

    public ClosedTab closeTab(String tabId) {
        for (Workspace workspace : workspaces) {
            Tab tab = workspace.removeTab(tabId);
            if (tab != null) {
                ClosedTab closed = new ClosedTab(tab, workspace.id(), workspace.name(), System.currentTimeMillis());
                workspace.recentlyClosed().push(closed);
                removeFromDuplicateIndex(workspace.id(), tab.id(), tab.url());
                return closed;
            }
        }
        throw new NotFoundException("Tab not found.");
    }

    /** Strict LIFO restoration: peek is visible in state; restore always pops. */
    public Tab restoreLatest(String workspaceId) {
        Workspace workspace = requireWorkspace(workspaceId);
        ClosedTab closed = workspace.recentlyClosed().pop();
        if (closed == null) throw new NotFoundException("Recently closed history is empty.");
        workspace.addTab(closed.tab());
        addToDuplicateIndex(workspace, closed.tab());
        activeWorkspaceId = workspace.id();
        return closed.tab();
    }

    public Reminder setReminder(String tabId, String title, long deadlineEpochMillis) {
        if (deadlineEpochMillis <= System.currentTimeMillis()) throw new IllegalArgumentException("Deadline must be in the future.");
        TabAndWorkspace tabAndWorkspace = findTab(tabId);
        cancelReminderForTab(tabId);
        Reminder reminder = new Reminder(newId("reminder"), tabId, blankToDefault(title, tabAndWorkspace.tab.title()), tabAndWorkspace.tab.url(), tabAndWorkspace.workspace.id(), tabAndWorkspace.workspace.name(), deadlineEpochMillis, System.currentTimeMillis());
        reminders.insert(reminder);
        return reminder;
    }

    public boolean cancelReminder(String reminderId) {
        for (Reminder reminder : reminders.snapshot()) if (reminder.id().equals(reminderId)) return reminders.remove(reminder);
        return dueReminders.removeIf(reminder -> reminder.id().equals(reminderId));
    }

    public void processDueReminders(long now) {
        while (reminders.peek() != null && reminders.peek().deadlineEpochMillis() <= now) {
            dueReminders.add(reminders.extractMin());
        }
    }

    public List<TabReference> duplicateMatches(String url) {
        String normalizedUrl = normalizeUrl(url);
        List<TabReference> matches = duplicateIndex.get(normalizedUrl);
        return matches == null ? List.of() : List.copyOf(matches);
    }

    public void hydrate(List<Workspace> savedWorkspaces, String savedActiveWorkspaceId, List<Reminder> pending, List<Reminder> due, List<ArchivedWorkspace> archived) {
        workspaces.clear();
        duplicateIndex.clear();
        reminders.clear();
        dueReminders.clear();
        archivedWorkspaces.clear();
        workspaces.addAll(savedWorkspaces);
        activeWorkspaceId = savedActiveWorkspaceId;
        if (activeWorkspace() == null && !workspaces.isEmpty()) activeWorkspaceId = workspaces.getFirst().id();
        for (Workspace workspace : workspaces) for (Tab tab : workspace.tabs()) addToDuplicateIndex(workspace, tab);
        for (Reminder reminder : pending) reminders.insert(reminder);
        dueReminders.addAll(due);
        archivedWorkspaces.addAll(archived);
        processDueReminders(System.currentTimeMillis());
    }

    private void cancelReminderForTab(String tabId) {
        for (Reminder reminder : reminders.snapshot()) if (reminder.tabId().equals(tabId)) { reminders.remove(reminder); return; }
    }

    private void addToDuplicateIndex(Workspace workspace, Tab tab) {
        String key = normalizeUrl(tab.url());
        List<TabReference> matches = duplicateIndex.get(key);
        if (matches == null) { matches = new ArrayList<>(); duplicateIndex.put(key, matches); }
        matches.add(new TabReference(workspace.id(), workspace.name(), tab.id(), tab.title(), tab.url()));
    }

    private void removeFromDuplicateIndex(String workspaceId, String tabId, String url) {
        String key = normalizeUrl(url);
        List<TabReference> matches = duplicateIndex.get(key);
        if (matches == null) return;
        matches.removeIf(match -> match.workspaceId().equals(workspaceId) && match.tabId().equals(tabId));
        if (matches.isEmpty()) duplicateIndex.remove(key);
    }

    private Workspace findWorkspace(String id) { for (Workspace workspace : workspaces) if (workspace.id().equals(id)) return workspace; return null; }
    private Workspace requireWorkspace(String id) { Workspace workspace = findWorkspace(id); if (workspace == null) throw new NotFoundException("Workspace not found."); return workspace; }
    private Workspace requireActiveWorkspace() { Workspace workspace = activeWorkspace(); if (workspace == null) throw new IllegalStateException("Create a workspace first."); return workspace; }
    private TabAndWorkspace findTab(String tabId) { for (Workspace workspace : workspaces) for (Tab tab : workspace.tabs()) if (tab.id().equals(tabId)) return new TabAndWorkspace(workspace, tab); throw new NotFoundException("Tab not found."); }
    private static String newId(String prefix) { return prefix + "-" + UUID.randomUUID(); }
    private static String requireText(String text, String name) { if (text == null || text.isBlank()) throw new IllegalArgumentException(name + " is required."); return text.trim(); }
    private static String blankToDefault(String text, String fallback) { return text == null || text.isBlank() ? fallback : text.trim(); }
    private static String hostFor(String url) { return URI.create(url).getHost(); }

    /** Matches the existing frontend rules: lower-case host, default-port
     * removal, non-root trailing slash removal, query and fragment retention. */
    public static String normalizeUrl(String value) {
        try {
            URI source = URI.create(requireText(value, "URL"));
            String scheme = source.getScheme();
            String host = source.getHost();
            if (scheme == null || host == null || !(scheme.equalsIgnoreCase("http") || scheme.equalsIgnoreCase("https"))) throw new IllegalArgumentException("Enter a valid http:// or https:// URL.");
            int port = source.getPort();
            if ((scheme.equalsIgnoreCase("http") && port == 80) || (scheme.equalsIgnoreCase("https") && port == 443)) port = -1;
            String path = source.getRawPath();
            if (path == null || path.isEmpty()) path = "/";
            if (path.length() > 1 && path.endsWith("/")) path = path.substring(0, path.length() - 1);
            return new URI(scheme.toLowerCase(), source.getRawUserInfo(), host.toLowerCase(), port, path, source.getRawQuery(), source.getRawFragment()).toASCIIString();
        } catch (Exception error) { throw new IllegalArgumentException("Enter a valid http:// or https:// URL."); }
    }

    public record TabReference(String workspaceId, String workspaceName, String tabId, String tabTitle, String url) { }
    public record ArchivedWorkspace(String workspaceId, String workspaceName, List<ClosedTab> recentlyClosedHistory) { }
    private record TabAndWorkspace(Workspace workspace, Tab tab) { }
    public static final class DuplicateUrlException extends RuntimeException { private final List<TabReference> matches; public DuplicateUrlException(List<TabReference> matches) { super("This page is already open in TabGrid."); this.matches = List.copyOf(matches); } public List<TabReference> matches() { return matches; } }
    public static final class NotFoundException extends RuntimeException { public NotFoundException(String message) { super(message); } }
}
