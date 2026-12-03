package com.tabflow.model;

import com.tabflow.dsa.CustomStack;
import java.util.ArrayList;
import java.util.List;
import java.util.Objects;

/**
 * A workspace owns its currently open tabs and exactly one recently-closed
 * stack. The backend service will later decide how to archive this history on
 * workspace deletion, rather than discarding it here.
 */
public final class Workspace {
    private final String id;
    private String name;
    private final long createdAtEpochMillis;
    private final List<Tab> tabs = new ArrayList<>();
    private final CustomStack<ClosedTab> recentlyClosed = new CustomStack<>();
    private String activeTabId;

    public Workspace(String id, String name, long createdAtEpochMillis) {
        this.id = requireText(id, "id");
        this.name = requireText(name, "name");
        if (createdAtEpochMillis < 0) {
            throw new IllegalArgumentException("createdAtEpochMillis cannot be negative.");
        }
        this.createdAtEpochMillis = createdAtEpochMillis;
    }

    public String id() { return id; }
    public String name() { return name; }
    public long createdAtEpochMillis() { return createdAtEpochMillis; }
    public List<Tab> tabs() { return List.copyOf(tabs); }
    public CustomStack<ClosedTab> recentlyClosed() { return recentlyClosed; }
    public String activeTabId() { return activeTabId; }

    public void rename(String updatedName) {
        name = requireText(updatedName, "name");
    }

    public void addTab(Tab tab) {
        Tab validatedTab = Objects.requireNonNull(tab, "tab cannot be null.");
        tabs.add(validatedTab);
        activeTabId = validatedTab.id();
    }

    public Tab removeTab(String tabId) {
        for (int index = 0; index < tabs.size(); index += 1) {
            if (tabs.get(index).id().equals(tabId)) {
                Tab removed = tabs.remove(index);
                if (removed.id().equals(activeTabId)) activeTabId = tabs.isEmpty() ? null : tabs.get(Math.max(0, index - 1)).id();
                return removed;
            }
        }
        return null;
    }

    public void selectTab(String tabId) {
        for (Tab tab : tabs) {
            if (tab.id().equals(tabId)) {
                activeTabId = tabId;
                return;
            }
        }
        throw new IllegalArgumentException("Tab does not belong to this workspace.");
    }

    private static String requireText(String value, String field) {
        Objects.requireNonNull(value, field + " cannot be null.");
        if (value.isBlank()) {
            throw new IllegalArgumentException(field + " cannot be blank.");
        }
        return value;
    }
}
