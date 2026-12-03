package com.tabflow.testsupport;

/** Tiny JDK-only assertion helpers, used because Maven/JUnit are not required for Stage 1. */
public final class TestSupport {
    private TestSupport() { }

    public static void assertEquals(Object expected, Object actual, String message) {
        if (expected == null ? actual != null : !expected.equals(actual)) {
            throw new AssertionError(message + " Expected: " + expected + ", actual: " + actual);
        }
    }

    public static void assertTrue(boolean condition, String message) {
        if (!condition) {
            throw new AssertionError(message);
        }
    }

    public static void assertFalse(boolean condition, String message) {
        assertTrue(!condition, message);
    }

    public static void assertNull(Object value, String message) {
        if (value != null) {
            throw new AssertionError(message + " Expected null, actual: " + value);
        }
    }
}
