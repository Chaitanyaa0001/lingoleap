"use client";

/**
 * Client state = a cache of the server's state.
 *
 * Components → store actions → FastAPI → SQLite. Every action calls the API
 * and replaces the cached learner state with the server's response, so the
 * backend is the only authority on XP, hearts, gems, streaks and progress.
 * Nothing game-related is stored in localStorage; only the theme preference
 * is cached there to avoid a flash of the wrong theme on load.
 */

import { useSyncExternalStore } from "react";
import { api, ApiError, type VoiceCapabilities } from "./api";
import type { AppState, CourseDef, CourseId, CourseProgress, Profile, Settings, ShopItemId, UnitDef } from "./types";

export type { AppState, NodeStatus, Profile, Settings, ThemePref } from "./types";

type Status = "idle" | "loading" | "ready" | "error";

interface StoreState {
  status: Status;
  error: string | null;
  me: AppState | null;
  courses: Partial<Record<CourseId, CourseDef>>;
  /** Server voice engines; null until known (or if the check failed). */
  voice: VoiceCapabilities | null;
}

const PREFS_KEY = "lingoleap:prefs";

let store: StoreState = { status: "idle", error: null, me: null, courses: {}, voice: null };
const SERVER_SNAPSHOT: StoreState = store;
const listeners = new Set<() => void>();

function set(patch: Partial<StoreState>) {
  store = { ...store, ...patch };
  listeners.forEach((l) => l());
}

function subscribe(l: () => void) {
  listeners.add(l);
  return () => listeners.delete(l);
}

/** Replace the cached learner state with a fresh server snapshot. */
function setMe(me: AppState) {
  cachePrefs(me.settings);
  set({ me, status: "ready", error: null });
}

function cachePrefs(s: Settings) {
  try {
    window.localStorage.setItem(PREFS_KEY, JSON.stringify({ theme: s.theme, animations: s.animations }));
  } catch {
    /* storage unavailable */
  }
}

/* ------------------------------------------------------------------ */
/* Hooks                                                               */
/* ------------------------------------------------------------------ */

export function useStore(): StoreState {
  return useSyncExternalStore(subscribe, () => store, () => SERVER_SNAPSHOT);
}

/** Learner state. Only call below <StateGate>, which guarantees it's loaded. */
export function useAppState(): AppState {
  const s = useStore();
  if (!s.me) throw new Error("useAppState used before the learner state loaded");
  return s.me;
}

export function useCourses(): Partial<Record<CourseId, CourseDef>> {
  return useStore().courses;
}

/** A loaded course (defaults to the active one). */
export function useCourse(id?: CourseId): CourseDef {
  const s = useStore();
  const course = s.courses[id ?? s.me!.activeCourse];
  if (!course) throw new Error(`Course ${id} not loaded`);
  return course;
}

export function getState(): AppState | null {
  return store.me;
}

export function getVoiceCaps(): VoiceCapabilities | null {
  return store.voice;
}

/* ------------------------------------------------------------------ */
/* Loading                                                             */
/* ------------------------------------------------------------------ */

let booting: Promise<void> | null = null;

/** Load learner + course content. Safe to call repeatedly (deduplicated). */
export function boot(): Promise<void> {
  if (booting) return booting;
  set({ status: store.me ? "ready" : "loading", error: null });
  booting = (async () => {
    try {
      const [me, courses, voice] = await Promise.all([
        api.me(),
        api.courses(),
        // Voice engines are optional: a failure here never blocks the app.
        api.voiceCapabilities().catch(() => ({ tts: {}, stt: null })),
      ]);
      set({ courses: Object.fromEntries(courses.map((c) => [c.id, c])), voice });
      setMe(me);
      // Daily resets happen at the learner's local midnight: keep the server's timezone in sync.
      const tz = Intl.DateTimeFormat().resolvedOptions().timeZone;
      if (tz && tz !== me.profile.timezone) setMe(await api.updateProfile({ timezone: tz }));
    } catch (e) {
      set({ status: store.me ? "ready" : "error", error: errorMessage(e) });
    } finally {
      booting = null;
    }
  })();
  return booting;
}

let refreshing: Promise<void> | null = null;

/**
 * Re-fetch learner state (heart regeneration, date rollover, ...). Does
 * nothing before the first load: pages that need the learner call boot()
 * through <StateGate>, and public pages (landing, legal) never hit the API.
 */
export function refresh(): Promise<void> {
  if (!store.me) return Promise.resolve();
  refreshing ??= api
    .me()
    .then(setMe)
    .catch(() => {
      /* keep showing cached state; the next refresh retries */
    })
    .finally(() => {
      refreshing = null;
    });
  return refreshing;
}

/* ------------------------------------------------------------------ */
/* Selectors (pure, on server data)                                    */
/* ------------------------------------------------------------------ */

const EMPTY_PROGRESS: CourseProgress = { levels: {}, claimedChests: [], status: {}, wordsLearned: 0, unitsCompleted: 0 };

export function courseProgress(s: AppState, courseId: CourseId = s.activeCourse): CourseProgress {
  return s.progress[courseId] ?? EMPTY_PROGRESS;
}

/** Units whose first lesson has been started (for the Practice word list). */
export function learnedUnits(s: AppState, course: CourseDef): UnitDef[] {
  const p = courseProgress(s, course.id);
  const units = course.units.filter((u) => (p.levels[u.nodes[0].id] ?? 0) > 0);
  return units.length ? units : course.units.slice(0, 1);
}

export function boostActive(s: AppState, now: number): boolean {
  return !!s.boostUntil && s.boostUntil > now;
}

export function shopPrice(s: AppState, id: ShopItemId): number {
  return s.shop.find((i) => i.id === id)?.price ?? 0;
}

/* ------------------------------------------------------------------ */
/* Actions                                                             */
/* ------------------------------------------------------------------ */

const inflight = new Map<string, Promise<unknown>>();

/** Collapse duplicate concurrent calls (double clicks) into one request. */
function once<T>(key: string, fn: () => Promise<T>): Promise<T> {
  const existing = inflight.get(key);
  if (existing) return existing as Promise<T>;
  const p = fn().finally(() => inflight.delete(key));
  inflight.set(key, p);
  return p;
}

export function errorMessage(e: unknown): string {
  return e instanceof ApiError || e instanceof Error ? e.message : "Something went wrong";
}

/** Optimistic: toggles flip instantly and roll back if the server rejects them. */
export async function updateSettings(patch: Partial<Settings>): Promise<void> {
  const prev = store.me;
  if (prev) setMe({ ...prev, settings: { ...prev.settings, ...patch } });
  try {
    setMe(await api.updateSettings(patch));
  } catch (e) {
    if (prev) setMe(prev);
    throw e;
  }
}

export async function updateProfile(patch: Partial<Pick<Profile, "name" | "username" | "email" | "avatarColor" | "status">>) {
  setMe(await once(`profile:${JSON.stringify(patch)}`, () => api.updateProfile(patch)));
}

export async function resetProgress() {
  setMe(await once("reset", () => api.reset("blank")));
}

export async function restoreDemo() {
  setMe(await once("reset", () => api.reset("demo")));
}

/** Returns an error message, or null on success. Each purchase carries an idempotency key. */
export async function buyItem(id: ShopItemId): Promise<string | null> {
  try {
    const res = await once(`buy:${id}`, () => api.purchase(id, crypto.randomUUID()));
    setMe(res.state);
    return null;
  } catch (e) {
    return errorMessage(e);
  }
}

export function refillHearts(): Promise<string | null> {
  return buyItem("refill");
}

export async function claimChest(nodeId: string): Promise<number> {
  const res = await once(`chest:${nodeId}`, () => api.claimChest(nodeId));
  setMe(res.state);
  return res.gems;
}

export async function claimQuest(questId: string): Promise<number> {
  const res = await once(`quest:${questId}`, () => api.claimQuest(questId));
  setMe(res.state);
  return res.reward;
}

/* Lessons: the player talks to the API directly; these keep the cache in sync. */

export function applyState(me: AppState) {
  setMe(me);
}

export function patchHearts(hearts: number) {
  if (store.me) setMe({ ...store.me, hearts });
}

export function patchSettingsLocal(patch: Partial<Settings>) {
  if (store.me) setMe({ ...store.me, settings: { ...store.me.settings, ...patch } });
}
