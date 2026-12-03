package com.tabflow.model;

import java.util.Objects;

/** Immutable simulated browser tab data. */
public record Tab(String id, String title, String url, long createdAtEpochMillis) {
    public Tab {
        id = requireText(id, "id");
        title = requireText(title, "title");
        url = requireText(url, "url");
        if (createdAtEpochMillis < 0) {
            throw new IllegalArgumentException("createdAtEpochMillis cannot be negative.");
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
