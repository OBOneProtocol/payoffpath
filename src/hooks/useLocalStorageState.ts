import { useEffect, useRef, useState } from "react";

const KEY_PREFIX = "payoffpath:";

/**
 * Persists state to the browser's localStorage under a namespaced key.
 * Client-side only: nothing here is transmitted anywhere. This is the only
 * form of "persistence" PayoffPath uses — there is no backend, account, or
 * server-side storage.
 *
 * @param isValid Optional shape guard. If provided, parsed storage content
 *   that fails the check is discarded in favor of initialValue instead of
 *   being trusted as-is. This guards against corrupted or manually-edited
 *   localStorage content, not against a specific attack (same-origin
 *   localStorage is only attacker-controllable if script execution on this
 *   origin is already compromised, at which point this check is not a
 *   security boundary — it's resilience against bad data, not intrusion).
 */
export function useLocalStorageState<T>(key: string, initialValue: T, isValid?: (value: unknown) => value is T) {
  const storageKey = `${KEY_PREFIX}${key}`;
  // The untouched default is not written, so a first visit (or a visit right
  // after "Delete all my data") leaves no payoffpath keys behind.
  const defaultRef = useRef(initialValue);

  const [value, setValue] = useState<T>(() => {
    try {
      const stored = window.localStorage.getItem(storageKey);
      if (!stored) return initialValue;
      const parsed = JSON.parse(stored);
      if (isValid && !isValid(parsed)) return initialValue;
      return parsed as T;
    } catch {
      return initialValue;
    }
  });

  useEffect(() => {
    try {
      if (Object.is(value, defaultRef.current)) {
        window.localStorage.removeItem(storageKey);
      } else {
        window.localStorage.setItem(storageKey, JSON.stringify(value));
      }
    } catch {
      // Storage can fail in private-browsing modes or when quota is exceeded.
      // Failing silently here is safe: it just means state won't persist
      // across reloads, not a data-loss or security issue.
    }
  }, [storageKey, value]);

  return [value, setValue] as const;
}

/**
 * Removes every PayoffPath key from this browser's localStorage, including
 * keys left by older versions of the app. Returns the number of keys removed.
 */
export function clearStoredData(): number {
  try {
    const keys: string[] = [];
    for (let i = 0; i < window.localStorage.length; i++) {
      const k = window.localStorage.key(i);
      if (k?.startsWith(KEY_PREFIX)) keys.push(k);
    }
    keys.forEach((k) => window.localStorage.removeItem(k));
    return keys.length;
  } catch {
    return 0;
  }
}
