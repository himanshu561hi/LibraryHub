/**
 * metadataCache.js
 * Lightweight in-memory TTL cache for non-sensitive exam metadata
 * (exam lists, published question counts, subject/topic trees).
 * Never caches student-specific private data.
 */

const store = new Map();
const DEFAULT_TTL_MS = 60_000;

export const getCache = (key) => {
  const entry = store.get(key);
  if (!entry) return null;
  if (Date.now() > entry.expiresAt) {
    store.delete(key);
    return null;
  }
  return entry.value;
};

export const setCache = (key, value, ttlMs = DEFAULT_TTL_MS) => {
  store.set(key, { value, expiresAt: Date.now() + ttlMs });
};

export const invalidateExamMetadataCache = () => {
  store.clear();
};

export default { getCache, setCache, invalidateExamMetadataCache };
