"use client";

/**
 * offline-cache — IndexedDB wrapper for read-only offline data cache
 *
 * Design decisions:
 * - No external library (idb, dexie) — avoids adding a dependency for a thin wrapper
 * - Single DB "nexo-offline" with one object store "cache"
 * - Keys are namespaced by user id: "<store>:<userId>"
 *   → prevents one user's cached data from leaking to the next session
 * - Each entry: { key, data, timestamp, userId }
 * - TTL enforced at read time — stale entries are served but flagged
 * - clearForUser(userId) called on logout and user switch
 * - Falls back gracefully (returns null) if IDB is unavailable (e.g. private browsing on some browsers)
 *
 * Usage:
 *   const idb = await openCache()
 *   await idb.set('products', userId, data)
 *   const hit = await idb.get('products', userId, 5 * 60_000)  // 5 min TTL
 *   await idb.clearForUser(userId)
 */

const DB_NAME = "nexo-offline";
const DB_VERSION = 1;
const STORE_NAME = "cache";

export interface CacheHit<T> {
  data: T;
  /** True if data is older than the requested TTL — still returned for offline use */
  stale: boolean;
  timestamp: number;
}

type CacheEntry<T> = {
  key: string;
  data: T;
  timestamp: number;
  userId: string;
};

// ── DB singleton ──────────────────────────────────────────────────────────────

let _db: IDBDatabase | null = null;
let _dbPromise: Promise<IDBDatabase | null> | null = null;

function openDB(): Promise<IDBDatabase | null> {
  if (_db) return Promise.resolve(_db);
  if (_dbPromise) return _dbPromise;

  _dbPromise = new Promise((resolve) => {
    if (typeof window === "undefined" || !window.indexedDB) {
      resolve(null);
      return;
    }

    const req = indexedDB.open(DB_NAME, DB_VERSION);

    req.onupgradeneeded = (e) => {
      const db = (e.target as IDBOpenDBRequest).result;
      if (!db.objectStoreNames.contains(STORE_NAME)) {
        db.createObjectStore(STORE_NAME, { keyPath: "key" });
      }
    };

    req.onsuccess = (e) => {
      _db = (e.target as IDBOpenDBRequest).result;
      // If DB is force-closed by the browser (e.g. storage quota), reset the singleton
      _db.onclose = () => {
        _db = null;
        _dbPromise = null;
      };
      resolve(_db);
    };

    req.onerror = () => {
      console.warn("[offline-cache] IndexedDB unavailable:", req.error?.message);
      resolve(null);
    };

    req.onblocked = () => {
      console.warn("[offline-cache] IndexedDB open blocked — another tab holds an older version");
      resolve(null);
    };
  });

  return _dbPromise;
}

// ── Helpers ───────────────────────────────────────────────────────────────────

function makeKey(store: string, userId: string): string {
  return `${store}:${userId}`;
}

function idbGet<T>(db: IDBDatabase, key: string): Promise<CacheEntry<T> | undefined> {
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE_NAME, "readonly");
    const req = tx.objectStore(STORE_NAME).get(key);
    req.onsuccess = () => resolve(req.result as CacheEntry<T> | undefined);
    req.onerror = () => reject(req.error);
  });
}

function idbPut<T>(db: IDBDatabase, entry: CacheEntry<T>): Promise<void> {
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE_NAME, "readwrite");
    const req = tx.objectStore(STORE_NAME).put(entry);
    req.onsuccess = () => resolve();
    req.onerror = () => reject(req.error);
  });
}

function idbGetAllKeys(db: IDBDatabase): Promise<string[]> {
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE_NAME, "readonly");
    const req = tx.objectStore(STORE_NAME).getAllKeys();
    req.onsuccess = () => resolve(req.result as string[]);
    req.onerror = () => reject(req.error);
  });
}

function idbDelete(db: IDBDatabase, key: string): Promise<void> {
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE_NAME, "readwrite");
    const req = tx.objectStore(STORE_NAME).delete(key);
    req.onsuccess = () => resolve();
    req.onerror = () => reject(req.error);
  });
}

// ── Public API ────────────────────────────────────────────────────────────────

export interface OfflineCache {
  /**
   * Read a cached entry.
   * Returns null if no entry exists.
   * Returns the entry with stale=true if it exceeds ttlMs — caller decides whether to use it.
   */
  get<T>(store: string, userId: string, ttlMs: number): Promise<CacheHit<T> | null>;

  /** Write / overwrite a cache entry. */
  set<T>(store: string, userId: string, data: T): Promise<void>;

  /**
   * Delete all cache entries belonging to userId.
   * Call this on logout and when switching users.
   */
  clearForUser(userId: string): Promise<void>;
}

/** Returns the cache interface, or null if IDB is unavailable. */
export async function openCache(): Promise<OfflineCache | null> {
  const db = await openDB();
  if (!db) return null;

  return {
    async get<T>(store: string, userId: string, ttlMs: number) {
      try {
        const entry = await idbGet<T>(db, makeKey(store, userId));
        if (!entry) return null;
        const stale = Date.now() - entry.timestamp > ttlMs;
        return { data: entry.data, stale, timestamp: entry.timestamp };
      } catch (err) {
        console.warn("[offline-cache] get failed:", err);
        return null;
      }
    },

    async set<T>(store: string, userId: string, data: T) {
      try {
        await idbPut<T>(db, {
          key: makeKey(store, userId),
          data,
          timestamp: Date.now(),
          userId,
        });
      } catch (err) {
        // QuotaExceededError — log and continue; cache is best-effort
        console.warn("[offline-cache] set failed:", err);
      }
    },

    async clearForUser(userId: string) {
      try {
        const allKeys = await idbGetAllKeys(db);
        const userKeys = allKeys.filter((k) => k.endsWith(`:${userId}`));
        await Promise.all(userKeys.map((k) => idbDelete(db, k)));
      } catch (err) {
        console.warn("[offline-cache] clearForUser failed:", err);
      }
    },
  };
}

// ── Convenience hook for components ──────────────────────────────────────────

import { useEffect, useRef, useState } from "react";

/**
 * useOfflineCache — returns a stable OfflineCache ref for use in components.
 * Returns null during SSR and while IDB is opening.
 */
export function useOfflineCache(): OfflineCache | null {
  const [cache, setCache] = useState<OfflineCache | null>(null);
  const opened = useRef(false);

  useEffect(() => {
    if (opened.current) return;
    opened.current = true;
    openCache().then(setCache);
  }, []);

  return cache;
}
