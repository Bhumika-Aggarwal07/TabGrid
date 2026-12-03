package com.tabflow.dsa;

import java.util.ArrayList;
import java.util.Collections;
import java.util.List;
import java.util.Objects;

/**
 * A small generic hash map built from an array of buckets.
 *
 * <p>When two keys have the same bucket index, their entries remain together
 * in that bucket's linked list (separate chaining). This class intentionally
 * does not delegate storage to {@code java.util.Map}.</p>
 */
public final class CustomHashMap<K, V> {
    private static final int DEFAULT_BUCKET_COUNT = 16;

    private final List<Entry<K, V>>[] buckets;
    private int entryCount;

    @SuppressWarnings("unchecked")
    public CustomHashMap(int bucketCount) {
        if (bucketCount <= 0) {
            throw new IllegalArgumentException("bucketCount must be greater than zero.");
        }

        buckets = (List<Entry<K, V>>[]) new List<?>[bucketCount];
        for (int index = 0; index < bucketCount; index += 1) {
            buckets[index] = new ArrayList<>();
        }
    }

    public CustomHashMap() {
        this(DEFAULT_BUCKET_COUNT);
    }

    /** Inserts a new entry or updates an existing key without changing size. */
    public void put(K key, V value) {
        List<Entry<K, V>> bucket = buckets[bucketIndexFor(key)];
        Entry<K, V> existing = findEntry(bucket, key);

        if (existing != null) {
            existing.value = value;
            return;
        }

        bucket.add(new Entry<>(key, value));
        entryCount += 1;
    }

    /** Returns the value for a key, or {@code null} when it is not present. */
    public V get(K key) {
        Entry<K, V> entry = findEntry(buckets[bucketIndexFor(key)], key);
        return entry == null ? null : entry.value;
    }

    public boolean containsKey(K key) {
        return findEntry(buckets[bucketIndexFor(key)], key) != null;
    }

    /** Removes a key and returns its former value, or {@code null} if absent. */
    public V remove(K key) {
        List<Entry<K, V>> bucket = buckets[bucketIndexFor(key)];
        for (int index = 0; index < bucket.size(); index += 1) {
            Entry<K, V> entry = bucket.get(index);
            if (Objects.equals(entry.key, key)) {
                bucket.remove(index);
                entryCount -= 1;
                return entry.value;
            }
        }
        return null;
    }

    public int size() {
        return entryCount;
    }

    public boolean isEmpty() {
        return entryCount == 0;
    }

    public void clear() {
        for (List<Entry<K, V>> bucket : buckets) {
            bucket.clear();
        }
        entryCount = 0;
    }

    public int bucketCount() {
        return buckets.length;
    }

    /** Exposes the calculated bucket index without exposing mutable storage. */
    public int bucketIndexFor(K key) {
        int hash = key == null ? 0 : key.hashCode();
        return Math.floorMod(hash, buckets.length);
    }

    /**
     * Returns a read-only snapshot for debugging or a future visualizer.
     * Changing this snapshot cannot change the map's internal bucket chains.
     */
    public List<List<EntrySnapshot<K, V>>> bucketSnapshot() {
        List<List<EntrySnapshot<K, V>>> snapshot = new ArrayList<>();
        for (List<Entry<K, V>> bucket : buckets) {
            List<EntrySnapshot<K, V>> chain = new ArrayList<>();
            for (Entry<K, V> entry : bucket) {
                chain.add(new EntrySnapshot<>(entry.key, entry.value));
            }
            snapshot.add(Collections.unmodifiableList(chain));
        }
        return Collections.unmodifiableList(snapshot);
    }

    private Entry<K, V> findEntry(List<Entry<K, V>> bucket, K key) {
        for (Entry<K, V> entry : bucket) {
            if (Objects.equals(entry.key, key)) {
                return entry;
            }
        }
        return null;
    }

    private static final class Entry<K, V> {
        private final K key;
        private V value;

        private Entry(K key, V value) {
            this.key = key;
            this.value = value;
        }
    }

    public record EntrySnapshot<K, V>(K key, V value) { }
}
