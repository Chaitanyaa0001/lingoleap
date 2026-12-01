"use client";

import { useEffect } from "react";
import { refresh, useStore } from "@/lib/store";

/** Applies theme + motion preferences to <html> and keeps server state fresh. */
export function ThemeSync() {
  const settings = useStore().me?.settings;
  const theme = settings?.theme;
  const animations = settings?.animations;

  useEffect(() => {
    if (!theme) return; // until loaded, the inline script's cached value applies
    const root = document.documentElement;
    const media = window.matchMedia("(prefers-color-scheme: dark)");
    const apply = () => {
      root.dataset.theme = theme === "system" ? (media.matches ? "dark" : "light") : theme;
    };
    apply();
    if (theme !== "system") return;
    media.addEventListener("change", apply);
    return () => media.removeEventListener("change", apply);
  }, [theme]);

  useEffect(() => {
    if (animations === undefined) return;
    document.documentElement.dataset.motion = animations ? "full" : "reduced";
  }, [animations]);

  // Heart regeneration and local-midnight rollovers are computed by the
  // server; re-fetch periodically and when the tab regains focus.
  useEffect(() => {
    const id = setInterval(() => void refresh(), 60_000);
    const onFocus = () => void refresh();
    window.addEventListener("focus", onFocus);
    return () => {
      clearInterval(id);
      window.removeEventListener("focus", onFocus);
    };
  }, []);

  return null;
}
