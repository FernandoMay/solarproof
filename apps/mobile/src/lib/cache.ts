import AsyncStorage from "@react-native-async-storage/async-storage";

const PREFIX = "solarproof:cache:";
const DEFAULT_TTL_MS = 60_000; // 1 minute

interface CacheEntry<T> {
  data: T;
  ts: number;
  ttl: number;
}

export async function cacheGet<T>(key: string): Promise<T | null> {
  try {
    const raw = await AsyncStorage.getItem(PREFIX + key);
    if (!raw) return null;
    const entry: CacheEntry<T> = JSON.parse(raw);
    if (Date.now() - entry.ts > entry.ttl) {
      AsyncStorage.removeItem(PREFIX + key).catch(() => {});
      return null;
    }
    return entry.data;
  } catch {
    return null;
  }
}

export async function cacheSet<T>(key: string, data: T, ttlMs: number = DEFAULT_TTL_MS): Promise<void> {
  try {
    const entry: CacheEntry<T> = { data, ts: Date.now(), ttl: ttlMs };
    await AsyncStorage.setItem(PREFIX + key, JSON.stringify(entry));
  } catch { /* ignore */ }
}

export async function cacheInvalidate(key: string): Promise<void> {
  try { await AsyncStorage.removeItem(PREFIX + key); } catch { /* ignore */ }
}

export async function cacheInvalidatePrefix(prefix: string): Promise<void> {
  try {
    const keys = await AsyncStorage.getAllKeys();
    const toRemove = keys.filter((k) => k.startsWith(PREFIX + prefix));
    if (toRemove.length > 0) { for (const k of toRemove) await AsyncStorage.removeItem(k); }
  } catch { /* ignore */ }
}

/** Stale-while-revalidate: return cached data immediately, fetch fresh in background */
export function swr<T>(
  key: string,
  fetcher: () => Promise<T>,
  onData: (data: T, fromCache: boolean) => void,
  ttlMs: number = DEFAULT_TTL_MS,
): () => void {
  let cancelled = false;

  // Return cached immediately
  cacheGet<T>(key).then((cached) => {
    if (cached && !cancelled) onData(cached, true);
  });

  // Fetch fresh
  fetcher()
    .then((fresh) => {
      if (cancelled) return;
      onData(fresh, false);
      cacheSet(key, fresh, ttlMs);
    })
    .catch(() => { /* keep cached */ });

  return () => { cancelled = true; };
}
