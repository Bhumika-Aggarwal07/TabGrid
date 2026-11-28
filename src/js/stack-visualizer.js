import Stack from "../dsa/Stack.js";

/**
 * Presentation controller for the real custom Stack implementation.
 */
export class StackVisualizer {
  constructor() {
    this.stack = new Stack();
  }

  getState() {
    return {
      size: this.stack.size(),
      top: this.stack.peek(),
      isEmpty: this.stack.isEmpty(),
      items: [...this.stack.items]
    };
  }

  push(value) {
    this.stack.push(value);
    return { action: "pushed", value, state: this.getState() };
  }

  pop() {
    const value = this.stack.pop();
    return { action: value === undefined ? "empty" : "popped", value, state: this.getState() };
  }

  peek() {
    const value = this.stack.peek();
    return { action: value === undefined ? "empty" : "peeked", value, state: this.getState() };
  }

  reset() {
    this.stack.clear();
    return { action: "reset", state: this.getState() };
  }
}

export default StackVisualizer;
