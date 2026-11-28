/**
 * A small HashMap implementation that stores entries in an array of buckets.
 *
 * Each bucket is an array. When different keys produce the same bucket index,
 * their entries live together in that bucket (separate chaining).
 */
export class HashMap {
  constructor(bucketCount = 16) {
    if (!Number.isInteger(bucketCount) || bucketCount <= 0) {
      throw new RangeError("bucketCount must be a positive integer.");
    }

    this.buckets = Array.from({ length: bucketCount }, () => []);
    this.entryCount = 0;
  }

  /**
   * Converts a key into a stable bucket index for this HashMap instance.
   *
   * Including the key type prevents, for example, the number 7 and the
   * string "7" from starting with the exact same hash input. Object and Symbol
   * keys can still share a bucket, which is safe because the bucket search
   * compares the original keys before using an entry.
   */
  _hashValue(key) {
    const text = `${typeof key}:${String(key)}`;
    let hash = 0;

    for (let index = 0; index < text.length; index += 1) {
      hash = (hash * 31 + text.charCodeAt(index)) >>> 0;
    }

    return hash;
  }

  _hash(key) {
    return this._hashValue(key) % this.buckets.length;
  }

  /**
   * Provides immutable display information without exposing bucket arrays.
   */
  getHashDetails(key) {
    const hash = this._hashValue(key);
    return Object.freeze({
      input: `${typeof key}:${String(key)}`,
      hash,
      bucketIndex: hash % this.buckets.length
    });
  }

  getBucketSnapshot() {
    return Object.freeze(this.buckets.map((bucket, index) => Object.freeze({
      index,
      entries: Object.freeze(bucket.map((entry) => Object.freeze({ key: entry.key, value: entry.value })))
    })));
  }

  _findEntryIndex(bucket, key) {
    return bucket.findIndex((entry) => this._keysMatch(entry.key, key));
  }

  _keysMatch(firstKey, secondKey) {
    // This treats NaN as the same key as NaN while treating 0 and -0 alike.
    return firstKey === secondKey || (Number.isNaN(firstKey) && Number.isNaN(secondKey));
  }

  /**
   * Inserts a new key-value pair or updates an existing key without changing
   * the number of entries.
   */
  set(key, value) {
    const bucket = this.buckets[this._hash(key)];
    const entryIndex = this._findEntryIndex(bucket, key);

    if (entryIndex >= 0) {
      bucket[entryIndex].value = value;
      return this;
    }

    bucket.push({ key, value });
    this.entryCount += 1;
    return this;
  }

  get(key) {
    const bucket = this.buckets[this._hash(key)];
    const entryIndex = this._findEntryIndex(bucket, key);

    return entryIndex >= 0 ? bucket[entryIndex].value : undefined;
  }

  has(key) {
    const bucket = this.buckets[this._hash(key)];
    return this._findEntryIndex(bucket, key) >= 0;
  }

  /**
   * Removes an entry and returns whether a matching key was present.
   */
  delete(key) {
    const bucket = this.buckets[this._hash(key)];
    const entryIndex = this._findEntryIndex(bucket, key);

    if (entryIndex < 0) {
      return false;
    }

    bucket.splice(entryIndex, 1);
    this.entryCount -= 1;
    return true;
  }

  keys() {
    return this.buckets.flatMap((bucket) => bucket.map((entry) => entry.key));
  }

  values() {
    return this.buckets.flatMap((bucket) => bucket.map((entry) => entry.value));
  }

  size() {
    return this.entryCount;
  }
}

export default HashMap;
