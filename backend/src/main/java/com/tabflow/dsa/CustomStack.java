package com.tabflow.dsa;

import java.util.ArrayList;
import java.util.Collections;
import java.util.List;

/**
 * A last-in, first-out (LIFO) stack backed by an ArrayList.
 * The last list element is the top of the stack.
 */
public final class CustomStack<T> {
    private final List<T> items = new ArrayList<>();

    public void push(T item) {
        items.add(item);
    }

    /** Removes and returns the newest item, or {@code null} when empty. */
    public T pop() {
        return items.isEmpty() ? null : items.remove(items.size() - 1);
    }

    /** Returns the newest item without removing it, or {@code null} when empty. */
    public T peek() {
        return items.isEmpty() ? null : items.get(items.size() - 1);
    }

    public boolean isEmpty() {
        return items.isEmpty();
    }

    public int size() {
        return items.size();
    }

    public void clear() {
        items.clear();
    }

    /** A read-only bottom-to-top view, suitable for API visualization. */
    public List<T> snapshotBottomToTop() {
        return Collections.unmodifiableList(new ArrayList<>(items));
    }
}
