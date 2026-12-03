package com.tabflow.model;

import java.util.Objects;

/** Immutable record placed onto a workspace's recently-closed stack. */
public record ClosedTab(
        Tab tab,
        String originalWorkspaceId,
        String originalWorkspaceName,
        long closedAtEpochMillis) {
    public ClosedTab {
        Objects.requireNonNull(tab, "tab cannot be null.");
        originalWorkspaceId = requireText(originalWorkspaceId, "originalWorkspaceId");
        originalWorkspaceName = requireText(originalWorkspaceName, "originalWorkspaceName");
        if (closedAtEpochMillis < 0) {
            throw new IllegalArgumentException("closedAtEpochMillis cannot be negative.");
        }
    }

    private static String requireText(String value, String field) {
        Objects.requireNonNull(value, field + " cannot be null.");
        if (value.isBlank()) {
            throw new IllegalArgumentException(field + " cannot be blank.");
        }
        return value;
    }
}
