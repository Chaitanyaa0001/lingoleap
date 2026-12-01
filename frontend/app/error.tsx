"use client";

import Link from "next/link";
import { useEffect } from "react";
import { Mascot } from "@/components/Mascot";
import { Button } from "@/components/ui/Button";

/**
 * Catches unexpected rendering errors anywhere below the root layout, so one
 * broken component shows a friendly screen instead of a blank page.
 */
export default function Error({ error, retry }: { error: unknown; retry: () => void }) {
  useEffect(() => {
    console.error(error);
  }, [error]);

  return (
    <main className="flex min-h-dvh flex-col items-center justify-center gap-4 px-4 text-center">
      <Mascot mood="sad" size={150} />
      <h1 className="text-[28px] font-extrabold text-ink-strong">Something went wrong</h1>
      <p className="max-w-sm text-[17px] text-muted-strong dark:text-ink">
        Leapy tripped over something. Your progress is saved on the server, so nothing is lost.
      </p>
      <Button className="mt-2 w-full max-w-xs" onClick={() => retry()}>
        Try again
      </Button>
      <Link href="/learn" className="text-[15px] font-extrabold uppercase tracking-[0.8px] text-duo-blue hover:brightness-110">
        Back to learning
      </Link>
    </main>
  );
}
