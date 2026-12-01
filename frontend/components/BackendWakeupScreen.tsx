"use client";

import { useEffect, useState, type ReactNode } from "react";
import { Mascot } from "@/components/Mascot";
import { Wordmark } from "@/components/Logo";
import { API_URL } from "@/lib/api";

const POLL_INTERVAL_MS = 3_000;
const REQUEST_TIMEOUT_MS = 8_000;
const WAKEUP_TIMEOUT_MS = 120_000;

type ScreenState = "connecting" | "error" | "ready";

function isHealthyResponse(value: unknown): boolean {
  return typeof value === "object" && value !== null && "status" in value && value.status === "ok";
}

export function BackendWakeupScreen({ children }: { children: ReactNode }) {
  const [screenState, setScreenState] = useState<ScreenState>("connecting");
  const [retryCount, setRetryCount] = useState(0);

  useEffect(() => {
    let stopped = false;
    let requestInFlight = false;
    let requestTimer: number | undefined;
    let requestController: AbortController | null = null;
    const startedAt = Date.now();

    const stopPolling = () => {
      stopped = true;
      window.clearInterval(pollTimer);
      window.clearTimeout(requestTimer);
      requestController?.abort();
    };

    const checkHealth = async () => {
      if (stopped || requestInFlight) return;

      requestInFlight = true;
      requestController = new AbortController();
      const controller = requestController;
      requestTimer = window.setTimeout(() => controller.abort(), REQUEST_TIMEOUT_MS);

      try {
        const response = await fetch(`${API_URL}/health`, {
          cache: "no-store",
          signal: controller.signal,
        });
        if (!response.ok || !isHealthyResponse(await response.json())) {
          throw new Error("Backend health check failed");
        }

        if (!stopped) {
          stopPolling();
          setScreenState("ready");
        }
      } catch {
        if (stopped) return;
        if (Date.now() - startedAt >= WAKEUP_TIMEOUT_MS) {
          stopPolling();
          setScreenState("error");
        }
      } finally {
        window.clearTimeout(requestTimer);
        if (requestController === controller) requestController = null;
        requestInFlight = false;
      }
    };

    const pollTimer = window.setInterval(() => void checkHealth(), POLL_INTERVAL_MS);
    void checkHealth();

    return stopPolling;
  }, [retryCount]);

  const ready = screenState === "ready";

  return (
    <>
      {ready && <div className="min-h-dvh animate-fade-in">{children}</div>}
      <main
        aria-busy={!ready && screenState !== "error"}
        aria-hidden={ready}
        className={`fixed inset-0 z-[100] flex min-h-dvh items-center justify-center overflow-y-auto bg-bg px-4 py-8 transition-opacity duration-500 ease-out motion-reduce:transition-none sm:px-6 ${
          ready ? "pointer-events-none opacity-0" : "opacity-100"
        }`}
      >
        <section className="w-full max-w-[440px] rounded-[32px] border-2 border-b-4 border-line bg-bg px-6 py-9 text-center shadow-[var(--shadow-pop)] sm:px-10 sm:py-11">
          <div className="flex justify-center">
            <Wordmark />
          </div>

          <div className="relative mx-auto mt-8 flex h-[168px] w-[220px] items-center justify-center">
            <span className="absolute left-5 top-6 h-3 w-3 animate-float rounded-full bg-duo-yellow motion-reduce:animate-none" />
            <span className="absolute right-7 top-10 h-2.5 w-2.5 animate-float rounded-full bg-duo-blue motion-reduce:animate-none [animation-delay:400ms]" />
            <span className="absolute bottom-5 left-10 h-2.5 w-2.5 animate-float rounded-full bg-duo-purple motion-reduce:animate-none [animation-delay:700ms]" />
            <Mascot mood={screenState === "error" ? "sad" : "wave"} motion="wave" size={148} />
          </div>

          <h1 className="mt-4 text-[25px] font-black leading-tight text-ink-strong sm:text-[28px]">
            {screenState === "error" ? "Leapy still can’t connect" : "Waking up your learning buddy..."}
          </h1>
          <p className="mx-auto mt-3 max-w-[340px] text-[16px] leading-relaxed text-muted-strong dark:text-ink">
            {screenState === "error"
              ? "The LingoLeap server hasn’t answered yet. Check your connection, then give it another try."
              : "The free server may be taking a little nap. Hang tight while we get things ready."}
          </p>

          {screenState === "error" ? (
            <button
              type="button"
              onClick={() => {
                setScreenState("connecting");
                setRetryCount((count) => count + 1);
              }}
              className="mt-7 inline-flex h-12 items-center justify-center rounded-2xl border-2 border-duo-green bg-duo-green px-7 text-[16px] font-extrabold text-white shadow-[0_4px_0_var(--green-dark)] transition-transform hover:-translate-y-0.5 focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-duo-blue motion-reduce:transition-none"
            >
              Try again
            </button>
          ) : (
            <p role="status" aria-live="polite" className="mt-7 flex items-center justify-center gap-2 text-[14px] font-extrabold text-muted-strong dark:text-muted">
              <span>Connecting to LingoLeap</span>
              <span aria-hidden="true" className="inline-flex gap-1">
                <span className="h-1.5 w-1.5 animate-bounce rounded-full bg-duo-green motion-reduce:animate-none" />
                <span className="h-1.5 w-1.5 animate-bounce rounded-full bg-duo-green motion-reduce:animate-none [animation-delay:150ms]" />
                <span className="h-1.5 w-1.5 animate-bounce rounded-full bg-duo-green motion-reduce:animate-none [animation-delay:300ms]" />
              </span>
            </p>
          )}
        </section>
      </main>
    </>
  );
}
