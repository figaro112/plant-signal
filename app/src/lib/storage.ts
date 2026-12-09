import * as SecureStore from 'expo-secure-store';

// Small encrypted values. An unreadable value (e.g. after a phone restore) counts as missing.
export function load(key: string): string | null {
  try {
    return SecureStore.getItem(key);
  } catch {
    return null;
  }
}

export const save = (key: string, value: string) => SecureStore.setItem(key, value);

export const remove = (key: string) => SecureStore.deleteItemAsync(key);
