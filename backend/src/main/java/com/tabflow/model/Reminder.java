package com.tabflow.model;

import java.util.Objects;

/**
 * A reminder ordered by deadline for the global CustomMinHeap. A unique ID is
 * used as a deterministic tie-breaker when two deadlines are equal.
 */
public record Reminder(
        String id,
        String tabId,
        String title,
        String url,
        String workspaceId,
        String workspaceName,
        long deadlineEpochMillis,
        long createdAtEpochMillis) implements Comparable<Reminder> {
    public Reminder {
        id = requireText(id, "id");
        tabId = requireText(tabId, "tabId");
        title = requireText(title, "title");
        url = requireText(url, "url");
        workspaceId = requireText(workspaceId, "workspaceId");
        workspaceName = requireText(workspaceName, "workspaceName");
        if (deadlineEpochMillis < 0 || createdAtEpochMillis < 0) {
            throw new IllegalArgumentException("Reminder timestamps cannot be negative.");
        }
    }

    @Override
    public int compareTo(Reminder other) {
        int deadlineComparison = Long.compare(deadlineEpochMillis, other.deadlineEpochMillis);
        return deadlineComparison != 0 ? deadlineComparison : id.compareTo(other.id);
    }

    private static String requireText(String value, String field) {
        Objects.requireNonNull(value, field + " cannot be null.");
        if (value.isBlank()) {
            throw new IllegalArgumentException(field + " cannot be blank.");
        }
        return value;
    }
}
