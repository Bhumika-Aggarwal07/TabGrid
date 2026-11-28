/**
 * A Stack stores items in last-in, first-out (LIFO) order.
 *
 * The end of the array is the top of the stack. This lets push and pop work
 * directly at the same end of the internal storage.
 */
export class Stack {
  constructor() {
    this.items = [];
  }

  /**
   * Adds an item to the top of the stack.
   */
  push(item) {
    this.items.push(item);
    return this;
  }

  /**
   * Removes and returns the most recently pushed item.
   * Returns undefined when the stack is empty.
   */
  pop() {
    return this.items.pop();
  }

  /**
   * Returns the top item without removing it.
   * Returns undefined when the stack is empty.
   */
  peek() {
    return this.items[this.items.length - 1];
  }

  isEmpty() {
    return this.items.length === 0;
  }

  size() {
    return this.items.length;
  }

  /**
   * Removes every item while keeping this Stack instance ready to reuse.
   */
  clear() {
    this.items.length = 0;
  }
}

export default Stack;
