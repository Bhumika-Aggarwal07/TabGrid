package com.tabflow.dsa;

import com.tabflow.model.Reminder;
import static com.tabflow.testsupport.TestSupport.assertEquals;
import static com.tabflow.testsupport.TestSupport.assertFalse;
import static com.tabflow.testsupport.TestSupport.assertNull;
import static com.tabflow.testsupport.TestSupport.assertTrue;

/** JDK-only unit tests for heap ordering and arbitrary reminder removal. */
public final class CustomMinHeapTest {
    public static void main(String[] args) {
        keepsEarliestDeadlineAtTheRoot();
        extractsEntriesInDeadlineOrder();
        usesIdsAsTieBreakers();
        removesAnArbitraryReminderAndRepairsTheHeap();
        safelyHandlesAnEmptyHeap();
        System.out.println("CustomMinHeapTest passed");
    }

    private static void keepsEarliestDeadlineAtTheRoot() {
        CustomMinHeap<Reminder> heap = new CustomMinHeap<>();
        heap.insert(reminder("late", 300));
        heap.insert(reminder("early", 100));
        heap.insert(reminder("middle", 200));
        assertEquals("early", heap.peek().id(), "peek should expose the earliest deadline.");
        assertEquals(3, heap.size(), "All inserted reminders should be retained.");
    }

    private static void extractsEntriesInDeadlineOrder() {
        CustomMinHeap<Reminder> heap = new CustomMinHeap<>();
        heap.insert(reminder("third", 300));
        heap.insert(reminder("first", 100));
        heap.insert(reminder("second", 200));
        assertEquals("first", heap.extractMin().id(), "First extract should be earliest.");
        assertEquals("second", heap.extractMin().id(), "Second extract should be next earliest.");
        assertEquals("third", heap.extractMin().id(), "Third extract should be latest.");
        assertTrue(heap.isEmpty(), "Extracting every item should empty the heap.");
    }

    private static void usesIdsAsTieBreakers() {
        CustomMinHeap<Reminder> heap = new CustomMinHeap<>();
        heap.insert(reminder("b", 100));
        heap.insert(reminder("a", 100));
        assertEquals("a", heap.extractMin().id(), "Equal deadlines should have deterministic ID order.");
    }

    private static void removesAnArbitraryReminderAndRepairsTheHeap() {
        CustomMinHeap<Reminder> heap = new CustomMinHeap<>();
        Reminder first = reminder("first", 100);
        Reminder middle = reminder("middle", 200);
        heap.insert(first);
        heap.insert(middle);
        heap.insert(reminder("last", 300));
        assertTrue(heap.remove(middle), "An existing reminder should be removable.");
        assertFalse(heap.remove(middle), "A removed reminder should no longer be present.");
        assertEquals("first", heap.extractMin().id(), "Heap order must survive removal.");
        assertEquals("last", heap.extractMin().id(), "Remaining entries must remain ordered.");
    }

    private static void safelyHandlesAnEmptyHeap() {
        CustomMinHeap<Reminder> heap = new CustomMinHeap<>();
        assertNull(heap.peek(), "Empty heaps should have no root.");
        assertNull(heap.extractMin(), "Extracting an empty heap should return null.");
    }

    private static Reminder reminder(String id, long deadline) {
        return new Reminder(id, "tab-" + id, "Title " + id, "https://example.com/" + id, "workspace", "Workspace", deadline, 1);
    }
}
