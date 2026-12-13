const KEY = 'encore.token';

/**
 * The JWT lives in localStorage (docs/BLUEPRINT.md D-15). Storage can throw when it is
 * disabled or full; the app then behaves as logged out instead of crashing.
 */
export const tokenStorage = {
  get(): string | null {
    try {
      return localStorage.getItem(KEY);
    } catch {
      return null;
    }
  },
  set(token: string): void {
    try {
      localStorage.setItem(KEY, token);
    } catch {
      // The session still works for this page load; it just won't survive a reload.
    }
  },
  clear(): void {
    try {
      localStorage.removeItem(KEY);
    } catch {
      // Nothing stored, or nothing we can do.
    }
  },
};
