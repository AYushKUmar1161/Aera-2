// When the site is rebuilt while a page is open, that page's scripts and server actions
// no longer exist on the server. Reloading once loads the new version.

const KEY = "aera-reloaded-at";

export function isStaleBuildError(error: unknown): boolean {
  const text = error instanceof Error ? `${error.name} ${error.message}` : String(error ?? "");
  return /ChunkLoadError|Loading chunk|Failed to fetch dynamically imported module|Server Action|unexpected response was received from the server/i.test(text);
}

/** Reloads the page, at most once a minute so a real error can't cause a reload loop. Returns true if reloading. */
export function reloadForNewVersion(): boolean {
  try {
    const last = Number(sessionStorage.getItem(KEY) || 0);
    if (Date.now() - last < 60_000) return false;
    sessionStorage.setItem(KEY, String(Date.now()));
  } catch {
    // Storage blocked: still reload once.
  }
  window.location.reload();
  return true;
}
