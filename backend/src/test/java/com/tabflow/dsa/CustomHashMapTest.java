package com.tabflow.dsa;

import static com.tabflow.testsupport.TestSupport.assertEquals;
import static com.tabflow.testsupport.TestSupport.assertFalse;
import static com.tabflow.testsupport.TestSupport.assertNull;
import static com.tabflow.testsupport.TestSupport.assertTrue;

/** JDK-only unit tests for the custom separate-chaining hash map. */
public final class CustomHashMapTest {
    public static void main(String[] args) {
        insertsAndRetrievesValues();
        updatesExistingKeysWithoutGrowing();
        handlesCollisionsWithSeparateChains();
        removesEntriesAndTracksSize();
        handlesMissingKeysAndEmptyMaps();
        System.out.println("CustomHashMapTest passed");
    }

    private static void insertsAndRetrievesValues() {
        CustomHashMap<String, Integer> map = new CustomHashMap<>();
        map.put("tab-1", 10);
        map.put("tab-2", 20);
        assertEquals(10, map.get("tab-1"), "A stored value should be retrievable.");
        assertEquals(20, map.get("tab-2"), "Each key should retain its own value.");
        assertEquals(2, map.size(), "Two inserted keys should give size two.");
    }

    private static void updatesExistingKeysWithoutGrowing() {
        CustomHashMap<String, String> map = new CustomHashMap<>();
        map.put("normalized-url", "first tab");
        map.put("normalized-url", "updated tab");
        assertEquals("updated tab", map.get("normalized-url"), "put should update an existing key.");
        assertEquals(1, map.size(), "Updating must not add a second entry.");
    }

    private static void handlesCollisionsWithSeparateChains() {
        CustomHashMap<CollisionKey, String> map = new CustomHashMap<>(1);
        CollisionKey first = new CollisionKey("first");
        CollisionKey second = new CollisionKey("second");
        map.put(first, "workspace A");
        map.put(second, "workspace B");
        assertEquals("workspace A", map.get(first), "The first colliding entry should remain accessible.");
        assertEquals("workspace B", map.get(second), "The second colliding entry should remain accessible.");
        assertEquals(2, map.bucketSnapshot().getFirst().size(), "Both collisions belong to the one bucket chain.");
    }

    private static void removesEntriesAndTracksSize() {
        CustomHashMap<String, String> map = new CustomHashMap<>();
        map.put("one", "1");
        map.put("two", "2");
        assertEquals("1", map.remove("one"), "remove should return the former value.");
        assertFalse(map.containsKey("one"), "Removed keys must not remain in the map.");
        assertEquals(1, map.size(), "Removing an entry should shrink size.");
        assertNull(map.remove("missing"), "Removing an unknown key should be safe.");
    }

    private static void handlesMissingKeysAndEmptyMaps() {
        CustomHashMap<String, String> map = new CustomHashMap<>();
        assertTrue(map.isEmpty(), "A new map should be empty.");
        assertNull(map.get("missing"), "An unknown key should return null.");
        assertFalse(map.containsKey("missing"), "An unknown key should not be reported as present.");
    }

    private record CollisionKey(String id) {
        @Override public int hashCode() { return 7; }
    }
}
