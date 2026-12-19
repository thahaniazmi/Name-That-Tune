/**
 * Get localStorage data (or fallback value), given a key
 * @param key The localStorage key
 * @param fallback Fallback value if the key is not found
 * @returns The data stored in localStorage, or the fallback value if not found
 */
export const getLocalStorageDataFromKey = <T = unknown>(key: string, fallback?: T): T => {
  let data: string | null = null;
  try {
    data = localStorage.getItem(key);
  } catch {
    return fallback as T;
  }

  if (data) {
    try {
      // If it's json parse it
      return JSON.parse(data) as T;
    } catch {
      // If it's just a string or something
      return data as unknown as T;
    }
  } else {
    return fallback as T;
  }
};
