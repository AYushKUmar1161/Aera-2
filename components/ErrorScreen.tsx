"use client";

import { useEffect } from "react";
import { isStaleBuildError, reloadForNewVersion } from "@/lib/staleBuild";

export default function ErrorScreen({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
  const stale = isStaleBuildError(error);
  useEffect(() => {
    if (stale) reloadForNewVersion();
    else console.error(error);
  }, [error, stale]);
  return (
    <div className="flex min-h-[60vh] items-center justify-center p-6">
      <div className="max-w-md text-center">
        <p className="font-serif text-3xl font-bold text-gray-900">{stale ? "Updating…" : "Something went wrong"}</p>
        <p className="mt-2 text-sm text-gray-500">
          {stale
            ? "A newer version of the site is ready. The page is reloading."
            : "This page hit an error. Reload to try again. If it keeps happening, check that the local database window is still open."}
        </p>
        <div className="mt-5 flex justify-center gap-2">
          <button className="btn-primary" onClick={() => window.location.reload()}>Reload page</button>
          {!stale && <button className="btn-ghost" onClick={() => reset()}>Try again</button>}
        </div>
        {error.digest && <p className="mt-4 text-xs text-gray-400">Error reference: {error.digest}</p>}
      </div>
    </div>
  );
}
