/**
 * Centralized client for the LingoLeap FastAPI backend.
 * Base URL: NEXT_PUBLIC_API_URL (see .env.example).
 */
import type {
  AchievementProgress,
  Answer,
  AnswerResult,
  AppState,
  CourseDef,
  Leaderboard,
  LessonReward,
  LessonSession,
  Profile,
  Settings,
  ShopItemId,
} from "./types";

export const API_URL = (process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:8000").replace(/\/$/, "");

export class ApiError extends Error {
  constructor(
    public status: number,
    public code: string,
    message: string,
  ) {
    super(message);
  }
}

async function request<T>(method: string, path: string, body?: unknown, timeoutMs = 15_000): Promise<T> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  const isForm = typeof FormData !== "undefined" && body instanceof FormData;
  let res: Response;
  try {
    res = await fetch(`${API_URL}${path}`, {
      method,
      headers: body === undefined || isForm ? undefined : { "Content-Type": "application/json" },
      body: body === undefined ? undefined : isForm ? (body as FormData) : JSON.stringify(body),
      signal: controller.signal,
      cache: "no-store",
    });
  } catch {
    throw new ApiError(0, "NETWORK", "Can't reach the LingoLeap server. Check that the backend is running.");
  } finally {
    clearTimeout(timer);
  }
  if (!res.ok) {
    let code = "HTTP_ERROR";
    let message = `Request failed (${res.status})`;
    try {
      const data = await res.json();
      code = data?.error?.code ?? code;
      message = data?.error?.message ?? message;
    } catch {
      /* non-JSON error body */
    }
    throw new ApiError(res.status, code, message);
  }
  return (await res.json()) as T;
}

/* ------------------------------------------------------------------ */

export interface VoiceCapabilities {
  /** Server text-to-speech engine per language ("piper" | "espeak-ng" | null). */
  tts: Record<string, string | null>;
  /** Server speech-to-text engine ("whisper" | null). */
  stt: string | null;
}

/** URL of server-generated speech (WAV) for text in a BCP-47 language. */
export function ttsUrl(text: string, lang: string, slow = false): string {
  const q = new URLSearchParams({ text, lang, slow: String(slow) });
  return `${API_URL}/voice/tts?${q}`;
}

export const api = {
  health: () => request<{ status: string }>("GET", "/health"),

  courses: () => request<CourseDef[]>("GET", "/courses?detail=true"),

  me: () => request<AppState>("GET", "/me"),
  updateProfile: (patch: Partial<Pick<Profile, "name" | "username" | "email" | "avatarColor" | "status" | "timezone">>) =>
    request<AppState>("PATCH", "/me", patch),
  updateSettings: (patch: Partial<Settings>) => request<AppState>("PATCH", "/me/settings", patch),
  reset: (mode: "blank" | "demo") => request<AppState>("POST", "/me/reset", { mode }),

  startLesson: (lessonId: string, speaking: boolean) => request<LessonSession>("POST", "/lessons/start", { lessonId, speaking }),
  answer: (attemptId: string, exerciseId: string, answer: Answer | null, action: "answer" | "skip" | "unavailable" = "answer") =>
    request<AnswerResult>("POST", "/lessons/answer", { attemptId, exerciseId, answer, action }),
  completeLesson: (attemptId: string) =>
    request<{ reward: LessonReward; alreadyCompleted: boolean; state: AppState }>("POST", "/lessons/complete", { attemptId }),
  abandonLesson: (attemptId: string) => request<{ attemptId: string }>("POST", "/lessons/abandon", { attemptId }),

  purchase: (item: ShopItemId, requestId: string) =>
    request<{ item: string; charged: boolean; state: AppState }>("POST", "/shop/purchase", { item, requestId }),
  claimChest: (nodeId: string) => request<{ gems: number; state: AppState }>("POST", `/chests/${nodeId}/claim`),
  claimQuest: (questId: string) => request<{ reward: number; state: AppState }>("POST", `/quests/${questId}/claim`),

  leaderboard: () => request<Leaderboard>("GET", "/leaderboard"),
  achievements: () => request<AchievementProgress[]>("GET", "/me/achievements"),
  voiceCapabilities: () => request<VoiceCapabilities>("GET", "/voice/capabilities", undefined, 5_000),
  transcribe: (audio: Blob, lang: string) => {
    const form = new FormData();
    form.append("audio", audio, "speech.webm");
    form.append("lang", lang);
    return request<{ transcript: string }>("POST", "/voice/transcribe", form, 60_000);
  },
  pronunciation: (expected: string, transcript: string) =>
    request<{ correct: boolean; score: number | null; notex: string | null; transcript: string; expected: string }>(
      "POST",
      "/voice/pronunciation",
      { expected, transcript },
    ),
};
