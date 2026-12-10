import AsyncStorage from '@react-native-async-storage/async-storage';

const KEYS = {
  TOKEN: 'stockflow_mobile_token',
  USER: 'stockflow_mobile_user',
  INVENTORY: 'stockflow_cache_inventory',
  TASKS: 'stockflow_cache_tasks',
  QUEUE: 'stockflow_offline_queue',
};

export async function saveJson<T>(key: string, value: T): Promise<void> {
  await AsyncStorage.setItem(key, JSON.stringify(value));
}

export async function loadJson<T>(key: string, fallback: T): Promise<T> {
  try {
    const raw = await AsyncStorage.getItem(key);
    return raw ? (JSON.parse(raw) as T) : fallback;
  } catch {
    return fallback;
  }
}

export const offlineStorage = {
  KEYS,
  saveToken: (token: string) => AsyncStorage.setItem(KEYS.TOKEN, token),
  getToken: () => AsyncStorage.getItem(KEYS.TOKEN),
  clearSession: async () => {
    await AsyncStorage.multiRemove([KEYS.TOKEN, KEYS.USER]);
  },
  saveUser: (user: unknown) => saveJson(KEYS.USER, user),
  getUser: <T>() => loadJson<T | null>(KEYS.USER, null),
  saveInventoryCache: <T>(items: T[]) => saveJson(KEYS.INVENTORY, items),
  getInventoryCache: <T>() => loadJson<T[]>(KEYS.INVENTORY, []),
  saveTasksCache: <T>(tasks: T[]) => saveJson(KEYS.TASKS, tasks),
  getTasksCache: <T>() => loadJson<T[]>(KEYS.TASKS, []),
};
