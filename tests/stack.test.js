import test from "node:test";
import assert from "node:assert/strict";
import Stack from "../src/dsa/Stack.js";

test("pushes individual and multiple items", () => {
  const stack = new Stack();

  stack.push("first");
  stack.push("second").push("third");

  assert.equal(stack.size(), 3);
  assert.equal(stack.peek(), "third");
});

test("pops items in last-in, first-out order", () => {
  const stack = new Stack();
  stack.push("first").push("second").push("third");

  assert.equal(stack.pop(), "third");
  assert.equal(stack.pop(), "second");
  assert.equal(stack.pop(), "first");
  assert.equal(stack.isEmpty(), true);
});

test("peeks without removing the top item", () => {
  const stack = new Stack();
  stack.push("saved session");

  assert.equal(stack.peek(), "saved session");
  assert.equal(stack.size(), 1);
  assert.equal(stack.pop(), "saved session");
});

test("handles an empty stack safely", () => {
  const stack = new Stack();

  assert.equal(stack.pop(), undefined);
  assert.equal(stack.peek(), undefined);
  assert.equal(stack.isEmpty(), true);
  assert.equal(stack.size(), 0);
});

test("tracks size as items are added and removed", () => {
  const stack = new Stack();

  stack.push("one");
  stack.push("two");
  assert.equal(stack.size(), 2);

  stack.pop();
  assert.equal(stack.size(), 1);
});

test("clears all items and can be reused", () => {
  const stack = new Stack();
  stack.push("tab one").push("tab two");

  stack.clear();

  assert.equal(stack.isEmpty(), true);
  assert.equal(stack.size(), 0);
  assert.equal(stack.peek(), undefined);

  stack.push("new tab");
  assert.equal(stack.pop(), "new tab");
});
