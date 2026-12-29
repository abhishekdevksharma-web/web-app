function getSessionStorage() {
  return typeof window === 'undefined' ? null : window.sessionStorage;
}

export async function getItemAsync(key: string): Promise<string | null> {
  return getSessionStorage()?.getItem(key) ?? null;
}

export async function setItemAsync(key: string, value: string): Promise<void> {
  const storage = getSessionStorage();
  if (!storage) throw new Error('Browser session storage is unavailable.');
  storage.setItem(key, value);
}

export async function deleteItemAsync(key: string): Promise<void> {
  getSessionStorage()?.removeItem(key);
}
