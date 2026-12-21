"use client";

import "./globals.css";
import ErrorScreen from "@/components/ErrorScreen";

// Shown if even the root layout fails (for example its script can't load).
export default function GlobalError({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
  return (
    <html lang="en">
      <body>
        <ErrorScreen error={error} reset={reset} />
      </body>
    </html>
  );
}
