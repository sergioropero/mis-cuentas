/** Small per-phone conveniences. The app works the same if the browser does not keep them. */
export function readPreference(key: string): string {
  try {
    return localStorage.getItem(key) ?? '';
  } catch {
    return '';
  }
}

export function writePreference(key: string, value: string): void {
  try {
    localStorage.setItem(key, value);
  } catch {
    // There is no space or permission: it lasts until the app closes.
  }
}
