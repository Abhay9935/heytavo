// Browser storage is optional (private browsing, quota limits and browser policy).
// Keep a session-local fallback so those restrictions cannot crash a workspace.
function createStorage(kind: 'localStorage' | 'sessionStorage') {
  const fallback = new Map<string, string>();
  let unavailable = false;
  const report = (error: unknown) => {
    if (!unavailable) console.warn(`DevMentor ${kind} unavailable; changes will only last for this session.`, error);
    unavailable = true;
  };
  return {
    getItem(key: string): string | null {
      if (fallback.has(key)) return fallback.get(key)!;
      try { return window[kind].getItem(key); } catch (error) { report(error); return null; }
    },
    setItem(key: string, value: string): boolean {
      fallback.set(key, String(value));
      try { window[kind].setItem(key, String(value)); fallback.delete(key); return true; } catch (error) { report(error); return false; }
    },
    removeItem(key: string) {
      fallback.delete(key);
      try { window[kind].removeItem(key); } catch (error) { report(error); }
    },
    keys(): string[] {
      try { return [...new Set([...Object.keys(window[kind]), ...fallback.keys()])]; }
      catch (error) { report(error); return [...fallback.keys()]; }
    },
  };
}

export const storage = createStorage('localStorage');
export const session = createStorage('sessionStorage');
