"use client";

import { useEffect, type ReactNode } from "react";
import { boot, useStore } from "@/lib/store";
import { Mascot } from "./Mascot";
import { Button } from "./ui/Button";

/**
 * Renders children only once the learner state and course content have
 * loaded from the API. Shows a loading screen, or an error with retry.
 */
export function StateGate({ children, fallback }: { children: ReactNode; fallback?: ReactNode }) {
  const { status, error, me } = useStore();

  useEffect(() => {
    void boot();
  }, []);

  if (me) return <>{children}</>;
  // Secondary areas (sidebar, mobile bars) just reserve space; the page's own
  // gate shows the loading screen and errors.
  if (fallback !== undefined) return <>{fallback}</>;

  if (status === "error") {
    return (
      <div className="flex min-h-dvh flex-col items-center justify-center gap-4 px-4 text-center">
        <Mascot mood="sad" size={140} />
        <h1 className="text-2xl font-extrabold text-ink-strong">We couldn&apos;t load your progress</h1>
        <p className="max-w-sm text-[17px] text-muted-strong dark:text-ink">{error}</p>
        <Button variant="secondary" className="mt-2 w-full max-w-xs" onClick={() => void boot()}>
          Try again
        </Button>
      </div>
    );
  }

  return (
    <div className="flex min-h-dvh flex-col items-center justify-center gap-4" role="status" aria-live="polite">
      <Mascot mood="happy" size={110} />
      <span className="text-[32px] font-black tracking-[-1px] text-duo-green">lingoleap</span>
      <span className="sr-only">Loading…</span>
    </div>
  );
}
