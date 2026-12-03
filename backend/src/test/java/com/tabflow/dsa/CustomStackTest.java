package com.tabflow.dsa;

import com.tabflow.model.ClosedTab;
import com.tabflow.model.Tab;
import com.tabflow.model.Workspace;
import static com.tabflow.testsupport.TestSupport.assertEquals;
import static com.tabflow.testsupport.TestSupport.assertNull;
import static com.tabflow.testsupport.TestSupport.assertTrue;

/** JDK-only unit tests for LIFO stack behavior and per-workspace ownership. */
public final class CustomStackTest {
    public static void main(String[] args) {
        pushesAndPopsInLifoOrder();
        peekingDoesNotRemoveTheTopItem();
        emptyOperationsAreSafe();
        clearingResetsTheStack();
        eachWorkspaceOwnsAnIndependentRecentlyClosedStack();
        System.out.println("CustomStackTest passed");
    }

    private static void pushesAndPopsInLifoOrder() {
        CustomStack<String> stack = new CustomStack<>();
        stack.push("older tab");
        stack.push("newer tab");
        assertEquals("newer tab", stack.pop(), "The last pushed item must be popped first.");
        assertEquals("older tab", stack.pop(), "The older item follows next.");
    }

    private static void peekingDoesNotRemoveTheTopItem() {
        CustomStack<Integer> stack = new CustomStack<>();
        stack.push(42);
        assertEquals(42, stack.peek(), "peek should see the top item.");
        assertEquals(1, stack.size(), "peek must not change stack size.");
        assertEquals(42, stack.pop(), "The peeked item must remain available to pop.");
    }

    private static void emptyOperationsAreSafe() {
        CustomStack<String> stack = new CustomStack<>();
        assertTrue(stack.isEmpty(), "A new stack should be empty.");
        assertNull(stack.pop(), "Popping an empty stack should return null.");
        assertNull(stack.peek(), "Peeking an empty stack should return null.");
    }

    private static void clearingResetsTheStack() {
        CustomStack<String> stack = new CustomStack<>();
        stack.push("one");
        stack.push("two");
        stack.clear();
        assertTrue(stack.isEmpty(), "clear should remove every item.");
        assertEquals(0, stack.size(), "A cleared stack has size zero.");
    }

    private static void eachWorkspaceOwnsAnIndependentRecentlyClosedStack() {
        Workspace firstWorkspace = new Workspace("w-1", "Research", 1);
        Workspace secondWorkspace = new Workspace("w-2", "Study", 1);
        ClosedTab closedTab = new ClosedTab(new Tab("t-1", "Notes", "https://example.com", 1), "w-1", "Research", 2);
        firstWorkspace.recentlyClosed().push(closedTab);
        assertEquals(1, firstWorkspace.recentlyClosed().size(), "The source workspace should retain its closed tab.");
        assertTrue(secondWorkspace.recentlyClosed().isEmpty(), "Another workspace must have a separate stack.");
    }
}
