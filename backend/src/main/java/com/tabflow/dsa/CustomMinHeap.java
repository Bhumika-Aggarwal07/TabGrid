package com.tabflow.dsa;

import java.util.ArrayList;
import java.util.Collections;
import java.util.List;
import java.util.Objects;

/**
 * A generic binary min heap. The smallest comparable item is kept at index 0.
 * It intentionally uses an ArrayList and heapify operations instead of
 * {@code java.util.PriorityQueue}.
 */
public final class CustomMinHeap<T extends Comparable<? super T>> {
    private final List<T> items = new ArrayList<>();

    public void insert(T item) {
        items.add(Objects.requireNonNull(item, "Heap items cannot be null."));
        heapifyUp(items.size() - 1);
    }

    public T peek() {
        return items.isEmpty() ? null : items.getFirst();
    }

    public T extractMin() {
        if (items.isEmpty()) {
            return null;
        }

        T smallest = items.getFirst();
        T last = items.removeLast();
        if (!items.isEmpty()) {
            items.set(0, last);
            heapifyDown(0);
        }
        return smallest;
    }

    /**
     * Removes the first equal item, then restores heap order. This is O(n)
     * to locate an arbitrary item and O(log n) to repair the heap.
     */
    public boolean remove(T item) {
        int index = items.indexOf(item);
        if (index < 0) {
            return false;
        }

        T last = items.removeLast();
        if (index < items.size()) {
            items.set(index, last);
            if (index > 0 && items.get(index).compareTo(items.get(parentOf(index))) < 0) {
                heapifyUp(index);
            } else {
                heapifyDown(index);
            }
        }
        return true;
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

    /** A read-only copy in real heap-array order (root is index 0). */
    public List<T> snapshot() {
        return Collections.unmodifiableList(new ArrayList<>(items));
    }

    private void heapifyUp(int startIndex) {
        int index = startIndex;
        while (index > 0) {
            int parent = parentOf(index);
            if (items.get(index).compareTo(items.get(parent)) >= 0) {
                return;
            }
            swap(index, parent);
            index = parent;
        }
    }

    private void heapifyDown(int startIndex) {
        int index = startIndex;
        while (true) {
            int left = leftChildOf(index);
            int right = rightChildOf(index);
            int smallest = index;

            if (left < items.size() && items.get(left).compareTo(items.get(smallest)) < 0) {
                smallest = left;
            }
            if (right < items.size() && items.get(right).compareTo(items.get(smallest)) < 0) {
                smallest = right;
            }
            if (smallest == index) {
                return;
            }

            swap(index, smallest);
            index = smallest;
        }
    }

    private int parentOf(int index) {
        return (index - 1) / 2;
    }

    private int leftChildOf(int index) {
        return index * 2 + 1;
    }

    private int rightChildOf(int index) {
        return index * 2 + 2;
    }

    private void swap(int first, int second) {
        T replacement = items.get(first);
        items.set(first, items.get(second));
        items.set(second, replacement);
    }
}
