import HashMap from "../dsa/HashMap.js";

/**
 * Presentation controller for the real custom HashMap. It contains no hashing
 * logic of its own; every operation delegates to HashMap methods.
 */
export class HashMapVisualizer {
  constructor(bucketCount = 8) {
    this.bucketCount = bucketCount;
    this.hashMap = new HashMap(bucketCount);
  }

  getState() {
    return {
      bucketCount: this.bucketCount,
      size: this.hashMap.size(),
      buckets: this.hashMap.getBucketSnapshot()
    };
  }

  insert(key, value) {
    const hashDetails = this.hashMap.getHashDetails(key);
    const bucketBefore = this.hashMap.getBucketSnapshot()[hashDetails.bucketIndex].entries;
    const updated = this.hashMap.has(key);
    const collision = !updated && bucketBefore.length > 0;

    this.hashMap.set(key, value);

    return {
      action: updated ? "updated" : "inserted",
      hashDetails,
      collision,
      value,
      state: this.getState()
    };
  }

  search(key) {
    const hashDetails = this.hashMap.getHashDetails(key);
    const found = this.hashMap.has(key);

    return {
      action: found ? "found" : "not-found",
      hashDetails,
      value: this.hashMap.get(key),
      state: this.getState()
    };
  }

  delete(key) {
    const hashDetails = this.hashMap.getHashDetails(key);
    const deleted = this.hashMap.delete(key);

    return {
      action: deleted ? "deleted" : "not-found",
      hashDetails,
      state: this.getState()
    };
  }

  reset() {
    this.hashMap = new HashMap(this.bucketCount);
    return { action: "reset", state: this.getState() };
  }
}

export default HashMapVisualizer;
