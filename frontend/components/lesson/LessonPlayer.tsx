"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useMemo, useState } from "react";
import { api, ApiError } from "@/lib/api";
import { exerciseTitle, praise } from "@/lib/display";
import { canRecognize, playSound, stopSpeaking } from "@/lib/media";
import { applyState, errorMessage, getState, patchHearts, patchSettingsLocal, refillHearts, useAppState } from "@/lib/store";
import type { Answer, AnswerResult, Exercise, LessonReward, LessonSession } from "@/lib/types";
import { cn } from "@/lib/utils";
import { CheckCircleIcon, ClockIcon, CloseIcon, FlameIcon, HeartIcon, XCircleIcon } from "../icons";
import { Mascot } from "../Mascot";
import { Button, ButtonLink } from "../ui/Button";
import { Modal, ProgressBar, toast, useMounted } from "../ui/primitives";
import {
  AssistExercise,
  bankWords,
  FillExercise,
  ListenExercise,
  MatchExercise,
  SelectExercise,
  SpeakExercise,
  TranslateExercise,
  TypeExercise,
} from "./exercises";
import { CompleteScreen, OutOfHeartsScreen, QuitModal, StreakScreen, TimeUpScreen } from "./screens";

/**
 * Lesson flow, driven by the server:
 *   POST /lessons/start → exercises (no answers)
 *   POST /lessons/answer per exercise → correct?, solution, hearts, next queue
 *   POST /lessons/complete → reward + fresh learner state
 */

export function LessonScreen({ lessonId }: { lessonId: string }) {
  const mounted = useMounted();
  // With cacheComponents the route stays mounted under <Activity>; every
  // fresh navigation into a lesson must start a brand-new attempt.
  const { bfcacheId } = useRouter();
  if (!mounted) return <LessonSkeleton />;
  return <LessonPlayer key={`${lessonId}:${bfcacheId}`} lessonId={lessonId} />;
}

export function LessonSkeleton() {
  return (
    <div className="mx-auto flex max-w-[1000px] items-center gap-4 px-4 pt-12 sm:px-10" aria-busy="true">
      <div className="h-6 w-6 rounded bg-locked" />
      <div className="h-4 flex-1 animate-pulse rounded-full bg-locked" />
      <div className="h-6 w-10 rounded bg-locked" />
    </div>
  );
}

type Phase =
  | "loading"
  | "error"
  | "locked"
  | "missing"
  | "answering"
  | "feedback"
  | "finishing"
  | "complete"
  | "streak"
  | "failed"
  | "timeup";

interface HistoryItem {
  exercise: Exercise;
  correct: boolean;
  solution: string;
}

const TEXT_KINDS = new Set(["type", "translate", "listen"]);

function formatClock(ms: number) {
  const s = Math.ceil(ms / 1000);
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`;
}

function LessonPlayer({ lessonId }: { lessonId: string }) {
  const router = useRouter();
  const s = useAppState();

  const [session, setSession] = useState<LessonSession | null>(null);
  const [phase, setPhase] = useState<Phase>("loading");
  const [loadError, setLoadError] = useState<string | null>(null);
  const [startKey, setStartKey] = useState(0);
  const [queue, setQueue] = useState<string[]>([]);
  const [total, setTotal] = useState(0);
  const [solved, setSolved] = useState(0);
  const [answer, setAnswer] = useState<Answer | null>(null);
  const [result, setResult] = useState<(AnswerResult & { title: string }) | null>(null);
  const [combo, setCombo] = useState(0);
  // Advances on "Continue" only, so a re-queued exercise gets a fresh component
  // but nothing remounts while feedback is showing.
  const [turn, setTurn] = useState(0);
  const [busy, setBusy] = useState(false);
  const [history, setHistory] = useState<HistoryItem[]>([]);
  const [reward, setReward] = useState<LessonReward | null>(null);
  const [quitOpen, setQuitOpen] = useState(false);
  const [reviewOpen, setReviewOpen] = useState(false);
  // Timed challenge: local countdown. The server enforces the real deadline.
  const [deadline, setDeadline] = useState<number | null>(null);
  const [remaining, setRemaining] = useState<number | null>(null);

  const byId = useMemo(() => new Map(session?.exercises.map((e) => [e.id, e]) ?? []), [session]);
  const current = queue.length ? byId.get(queue[0]) : undefined;
  const leave = useCallback(() => router.push(session?.isPractice ? "/practice" : "/learn"), [router, session]);

  // Start (or restart) the lesson on the server.
  useEffect(() => {
    let cancelled = false;
    const speaking = canRecognize() && (getState()?.settings.speaking ?? false);
    api.startLesson(lessonId, speaking).then(
      (sess) => {
        if (cancelled) return;
        setSession(sess);
        setQueue(sess.queue);
        setTotal(sess.total);
        setSolved(sess.solved);
        setDeadline(sess.timeLimitMs ? Date.now() + sess.timeLimitMs : null);
        setRemaining(sess.timeLimitMs);
        setPhase("answering");
      },
      (e) => {
        if (cancelled) return;
        const code = e instanceof ApiError ? e.code : "";
        if (code === "OUT_OF_HEARTS") setPhase("failed");
        else if (code === "NODE_LOCKED") setPhase("locked");
        else if (code === "NOT_FOUND" || code === "NOT_A_LESSON" || code === "NOT_ENROLLED") setPhase("missing");
        else {
          setLoadError(errorMessage(e));
          setPhase("error");
        }
      },
    );
    return () => {
      cancelled = true;
    };
  }, [lessonId, startKey]);

  const timeUp = useCallback(() => {
    if (session) void api.abandonLesson(session.attemptId).catch(() => {});
    playSound("wrong");
    setPhase("timeup");
  }, [session]);

  // Countdown while the learner is answering.
  const ticking = deadline !== null && (phase === "answering" || phase === "feedback");
  useEffect(() => {
    if (!ticking || deadline === null) return;
    const tick = () => {
      const left = Math.max(0, deadline - Date.now());
      setRemaining(left);
      if (left === 0) timeUp();
    };
    tick();
    const id = setInterval(tick, 250);
    return () => clearInterval(id);
  }, [ticking, deadline, timeUp]);

  // Never leave speech playing after leaving the lesson.
  useEffect(() => () => stopSpeaking(), []);

  const finish = useCallback(async () => {
    if (!session) return;
    setPhase("finishing");
    try {
      const res = await api.completeLesson(session.attemptId); // idempotent: safe to retry
      applyState(res.state);
      setReward(res.reward);
      setPhase("complete");
      // One toast per achievement, for its highest newly reached level.
      const best = new Map<string, (typeof res.reward.achievements)[number]>();
      for (const a of res.reward.achievements) if ((best.get(a.id)?.tier ?? 0) < a.tier) best.set(a.id, a);
      [...best.values()].slice(0, 3).forEach((a) => toast(`${a.icon} Achievement unlocked: ${a.title} level ${a.tier}!`, "success"));
    } catch (e) {
      if (e instanceof ApiError && e.code === "TIME_UP") return setPhase("timeup");
      setLoadError(errorMessage(e));
      setPhase("error");
    }
  }, [session]);

  const restart = useCallback(() => {
    setHistory([]);
    setCombo(0);
    setAnswer(null);
    setResult(null);
    setDeadline(null);
    setPhase("loading");
    setStartKey((k) => k + 1);
  }, []);

  const check = useCallback(
    async (forced?: Answer | null, action: "answer" | "skip" | "unavailable" = "answer") => {
      if (!session || !current || phase !== "answering" || busy) return;
      const raw = forced !== undefined ? forced : answer;
      const value = current.kind === "translate" || current.kind === "listen" ? bankWords(raw) : raw;
      setBusy(true);
      try {
        const r = await api.answer(session.attemptId, current.id, action === "answer" ? value : null, action);
        if (r.skipped) {
          // "Can't listen/speak now": exercise dropped, setting switched off on the server.
          patchSettingsLocal(current.kind === "listen" ? { listening: false } : { speaking: false });
          toast(`${current.kind === "listen" ? "Listening" : "Speaking"} exercises turned off. Re-enable them in Settings.`);
          setQueue(r.queue);
          setTotal(r.total);
          setSolved(r.solved);
          setAnswer(null);
          if (r.finished) await finish();
          return;
        }
        patchHearts(r.hearts);
        playSound(r.correct ? "correct" : "wrong");
        setCombo(r.combo);
        const title = r.correct
          ? getState()?.settings.motivational
            ? praise()
            : "Correct!"
          : current.kind === "speak"
            ? "Not quite. Try again later!"
            : TEXT_KINDS.has(current.kind)
              ? "Correct solution:"
              : "Correct answer:";
        setResult({ ...r, title });
        setHistory((h) => [...h, { exercise: current, correct: r.correct, solution: r.solution }]);
        setPhase("feedback");
      } catch (e) {
        if (e instanceof ApiError && e.code === "OUT_OF_HEARTS") setPhase("failed");
        else if (e instanceof ApiError && e.code === "TIME_UP") setPhase("timeup");
        else if (e instanceof ApiError && e.code === "LESSON_NOT_ACTIVE") {
          // The session was replaced (e.g. the lesson was opened in another tab): start fresh.
          toast("This lesson was restarted because it was opened again.");
          restart();
        } else toast(errorMessage(e), "error");
      } finally {
        setBusy(false);
      }
    },
    [answer, busy, current, finish, phase, restart, session],
  );

  const next = useCallback(() => {
    if (!result) return;
    setQueue(result.queue);
    setSolved(result.solved);
    setTotal(result.total);
    setAnswer(null);
    setResult(null);
    setTurn((t) => t + 1);
    if (result.failed) setPhase("failed");
    else if (result.finished) void finish();
    else setPhase("answering");
  }, [finish, result]);

  // Enter to check / continue (typing exercises handle their own Enter).
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== "Enter" || quitOpen || busy) return;
      const tag = (e.target as HTMLElement)?.tagName;
      if (tag === "TEXTAREA") return;
      if (tag === "BUTTON" && phase !== "feedback") return;
      e.preventDefault();
      if (phase === "answering" && answer != null) void check();
      else if (phase === "feedback") next();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [answer, busy, check, next, phase, quitOpen]);

  const quit = () => {
    if (session) void api.abandonLesson(session.attemptId).catch(() => {});
    leave();
  };

  /* -------------------------------------------------------------- */

  if (phase === "loading" || phase === "finishing") return <LessonSkeleton />;
  if (phase === "locked" || phase === "missing") return <LessonMissing locked={phase === "locked"} />;
  if (phase === "error") {
    return (
      <div className="flex min-h-dvh flex-col items-center justify-center gap-4 px-4 text-center">
        <Mascot mood="sad" size={140} />
        <h1 className="text-2xl font-extrabold text-ink-strong">Something went wrong</h1>
        <p className="max-w-sm text-muted-strong dark:text-ink">{loadError}</p>
        <Button
          variant="secondary"
          className="w-full max-w-xs"
          onClick={() => {
            if (session && !queue.length) void finish();
            else {
              setPhase("loading");
              setStartKey((k) => k + 1);
            }
          }}
        >
          Try again
        </Button>
        <ButtonLink href="/learn" variant="ghost">
          Back to learning
        </ButtonLink>
      </div>
    );
  }

  if (phase === "complete" && reward) {
    return (
      <>
        <CompleteScreen
          reward={reward}
          accuracy={reward.accuracy}
          durationMs={reward.durationMs}
          perfect={reward.perfect}
          isPractice={!!session?.isPractice}
          heading={session?.timeLimitMs ? "Challenge complete!" : undefined}
          onReview={() => setReviewOpen(true)}
          onContinue={() => (reward.streakExtended ? setPhase("streak") : leave())}
        />
        <ReviewModal open={reviewOpen} onClose={() => setReviewOpen(false)} history={history} />
      </>
    );
  }
  if (phase === "streak" && reward) return <StreakScreen streak={reward.streak} onContinue={leave} />;
  if (phase === "timeup") {
    return (
      <TimeUpScreen
        solved={solved}
        total={total}
        onRetry={restart}
        onQuit={leave}
      />
    );
  }
  if (phase === "failed") {
    return (
      <OutOfHeartsScreen
        onRefill={async () => {
          const err = await refillHearts();
          if (err) return toast(err, "error");
          playSound("chest");
          toast("Hearts refilled!", "success");
          if (session && queue.length) setPhase("answering");
          else {
            setPhase("loading");
            setStartKey((k) => k + 1);
          }
        }}
        onPractice={() => router.push("/lesson/practice")}
        onQuit={quit}
      />
    );
  }
  if (!session) return <LessonSkeleton />;

  const exProps = {
    value: answer,
    onChange: setAnswer,
    disabled: phase !== "answering" || busy,
    ttsLang: session.ttsLang,
    language: session.language,
  };
  const progress = phase === "feedback" && result ? result.solved : solved;

  return (
    <div className="flex min-h-dvh flex-col">
      {/* Header */}
      <header className="mx-auto flex w-full max-w-[1000px] items-center gap-4 px-4 pt-6 sm:px-10 sm:pt-12">
        <button
          onClick={() => (history.length > 0 ? setQuitOpen(true) : quit())}
          aria-label="Quit lesson"
          className="text-muted transition-colors hover:text-muted-strong"
        >
          <CloseIcon size={26} />
        </button>
        <div className="relative flex-1">
          {combo >= 2 && s.settings.motivational && (
            <span className="absolute -top-6 left-0 flex animate-pop-in items-center gap-1 text-[13px] font-extrabold uppercase tracking-[0.8px] text-duo-orange">
              <FlameIcon size={14} /> {combo} in a row
            </span>
          )}
          <ProgressBar value={progress} max={total} color={combo >= 3 ? "var(--orange)" : "var(--green)"} height={16} />
        </div>
        <div className="flex items-center gap-1.5 text-[17px] font-extrabold">
          {remaining !== null ? (
            <span
              role="timer"
              aria-label={`${Math.ceil(remaining / 1000)} seconds left`}
              className={cn(
                "flex min-w-[76px] items-center justify-center gap-1.5 rounded-xl border-2 px-2 py-1 tabular-nums",
                remaining <= 15_000 ? "animate-pulse border-duo-red text-duo-red" : "border-line text-duo-blue",
              )}
            >
              <ClockIcon size={20} />
              {formatClock(remaining)}
            </span>
          ) : session.isPractice ? (
            <>
              <HeartIcon size={28} />
              <span className="text-[22px] text-duo-red">∞</span>
            </>
          ) : (
            <>
              <HeartIcon
                size={28}
                filled={s.hearts > 0}
                className={cn(phase === "feedback" && result?.penalized && "animate-shake")}
              />
              <span className={s.hearts > 0 ? "text-duo-red" : "text-muted"}>{s.hearts}</span>
            </>
          )}
        </div>
      </header>

      {/* Exercise */}
      <main className="flex flex-1 justify-center px-4 py-6 sm:py-10">
        {current && (
          <div key={`${current.id}-${turn}`} className="w-full max-w-[600px] animate-fade-in">
            <h1 className="mb-6 text-[24px] font-extrabold leading-tight text-ink-strong sm:mb-8 sm:text-[32px]">
              {exerciseTitle(current, session.language)}
            </h1>
            {current.kind === "select" && <SelectExercise exercise={current} {...exProps} />}
            {current.kind === "assist" && <AssistExercise exercise={current} {...exProps} />}
            {current.kind === "translate" && <TranslateExercise exercise={current} {...exProps} />}
            {current.kind === "listen" && <ListenExercise exercise={current} {...exProps} />}
            {current.kind === "match" && <MatchExercise exercise={current} {...exProps} onAutoCheck={(v) => void check(v)} />}
            {current.kind === "fill" && <FillExercise exercise={current} {...exProps} />}
            {current.kind === "type" && <TypeExercise exercise={current} {...exProps} onAutoCheck={() => void check()} />}
            {current.kind === "speak" && <SpeakExercise exercise={current} {...exProps} />}
          </div>
        )}
      </main>

      {/* Footer / feedback */}
      <footer
        className={cn(
          "border-t-2 transition-colors",
          phase === "feedback"
            ? result?.correct
              ? "border-transparent bg-[var(--correct-bg)]"
              : "border-transparent bg-[var(--wrong-bg)]"
            : "border-line",
        )}
      >
        <div className="mx-auto flex min-h-[140px] max-w-[1000px] flex-col justify-center gap-4 px-4 py-5 sm:flex-row sm:items-center sm:justify-between sm:px-10">
          {phase === "feedback" && result ? (
            <>
              <div
                className={cn(
                  "flex animate-slide-up items-center gap-4",
                  result.correct ? "text-[var(--correct-text)]" : "text-[var(--wrong-text)]",
                )}
                role="status"
              >
                <span className="hidden h-20 w-20 items-center justify-center rounded-full bg-bg sm:flex">
                  {result.correct ? <CheckCircleIcon size={44} /> : <XCircleIcon size={44} />}
                </span>
                <div>
                  <p className="text-2xl font-extrabold">{result.title}</p>
                  {result.note && <p className="mt-1 text-[17px] font-bold">{result.note}</p>}
                  {result.transcript != null && (
                    <p className="mt-1 text-[15px] font-semibold">
                      We heard “{result.transcript}”{result.score != null && ` · ${result.score}% match`}
                    </p>
                  )}
                  {(!result.correct || result.note) && result.solution && current?.kind !== "speak" && (
                    <p className="mt-1 text-[17px] font-semibold">{result.correct ? `Meaning: ${result.solution}` : result.solution}</p>
                  )}
                </div>
              </div>
              <Button variant={result.correct ? "primary" : "danger"} className="w-full sm:w-[150px]" onClick={next} autoFocus>
                Continue
              </Button>
            </>
          ) : (
            <>
              {current?.kind === "listen" || current?.kind === "speak" ? (
                <Button
                  variant="outline"
                  disabled={busy}
                  className="hidden text-muted-strong! sm:inline-flex dark:text-muted!"
                  onClick={() => void check(null, "unavailable")}
                >
                  {current.kind === "listen" ? "Can't listen now" : "Can't speak now"}
                </Button>
              ) : (
                <Button
                  variant="outline"
                  disabled={busy}
                  className="hidden text-muted-strong! sm:inline-flex dark:text-muted!"
                  onClick={() => void check(null, "skip")}
                >
                  Skip
                </Button>
              )}
              <Button
                className="w-full sm:w-[150px]"
                disabled={answer == null || current?.kind === "match" || busy}
                onClick={() => void check()}
              >
                {busy ? "Checking…" : "Check"}
              </Button>
            </>
          )}
        </div>
      </footer>

      <QuitModal open={quitOpen} onStay={() => setQuitOpen(false)} onQuit={quit} />
    </div>
  );
}

function promptOf(ex: Exercise): string {
  switch (ex.kind) {
    case "select":
    case "assist":
      return ex.prompt;
    case "translate":
    case "type":
      return ex.source;
    case "listen":
      return `Listening: ${ex.audio}`;
    case "fill":
      return ex.translation;
    case "speak":
      return `Speaking: ${ex.text}`;
    case "match":
      return "Matching pairs";
  }
}

function ReviewModal({ open, onClose, history }: { open: boolean; onClose: () => void; history: HistoryItem[] }) {
  return (
    <Modal open={open} onClose={onClose} className="max-h-[80vh] max-w-lg overflow-y-auto">
      <h2 className="mb-4 text-2xl font-extrabold text-ink-strong">Lesson review</h2>
      <div className="space-y-2">
        {history
          .filter((h) => h.exercise.kind !== "match")
          .map((h, i) => (
            <div key={i} className="flex items-start gap-3 rounded-2xl border-2 border-line p-3">
              <span className={h.correct ? "text-duo-green" : "text-duo-red"}>
                {h.correct ? <CheckCircleIcon size={24} /> : <XCircleIcon size={24} />}
              </span>
              <div>
                <p className="font-extrabold text-ink-strong">{promptOf(h.exercise)}</p>
                <p className="text-muted-strong dark:text-muted">{h.solution}</p>
              </div>
            </div>
          ))}
      </div>
    </Modal>
  );
}

function LessonMissing({ locked }: { locked?: boolean }) {
  return (
    <div className="flex min-h-dvh flex-col items-center justify-center gap-4 px-4 text-center">
      <Mascot mood={locked ? "sleep" : "sad"} size={150} />
      <h1 className="text-2xl font-extrabold text-ink-strong">{locked ? "This lesson is locked" : "Lesson not found"}</h1>
      <p className="text-muted-strong dark:text-ink">
        {locked ? "Complete all levels above it on your path to unlock it." : "We couldn't find that lesson in your courses."}
      </p>
      <ButtonLink href="/learn" className="mt-2">
        Back to learning
      </ButtonLink>
      <Link href="/practice" className="text-[15px] font-extrabold uppercase tracking-[0.8px] text-duo-blue">
        Practice instead
      </Link>
    </div>
  );
}
