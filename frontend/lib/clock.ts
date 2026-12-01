"use client";

import { useSyncExternalStore } from "react";

/**
 * A shared, ticking clock.
 *
 * With `cacheComponents`, Next.js prerenders client components at build
 * time and forbids reading the current time there. `useNow()` returns
 * `null` during prerender + hydration and a live Date afterwards, so
 * time-dependent UI (streak status, league countdown) renders on the client.
 */
let current = 0;
const listeners = new Set<() => void>();
let timer: ReturnType<typeof setInterval> | null = null;

function subscribe(cb: () => void) {
  listeners.add(cb);
  if (!timer) {
    timer = setInterval(() => {
      current = Date.now();
      listeners.forEach((l) => l());
    }, 30_000);
  }
  return () => {
    listeners.delete(cb);
    if (!listeners.size && timer) {
      clearInterval(timer);
      timer = null;
    }
  };
}

function getSnapshot() {
  if (!current) current = Date.now();
  return current;
}

export function useNow(): Date | null {
  const t = useSyncExternalStore(subscribe, getSnapshot, () => 0);
  return t ? new Date(t) : null;
}
