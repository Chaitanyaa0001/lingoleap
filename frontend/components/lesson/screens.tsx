"use client";

import { useEffect, type ReactNode } from "react";
import { playSound } from "@/lib/media";
import { shopPrice, useAppState } from "@/lib/store";
import type { LessonReward } from "@/lib/types";
import { addDays, cn, dayOfWeek, formatDuration } from "@/lib/utils";
import { BoltIcon, ClockIcon, FlameIcon, GemIcon, HeartIcon, TargetIcon } from "../icons";
import { Mascot, MascotCompanion } from "../Mascot";
import { Button } from "../ui/Button";
import { Confetti, Modal } from "../ui/primitives";

function StatCard({ label, color, icon, value }: { label: string; color: string; icon: ReactNode; value: string }) {
  return (
    <div className="flex-1 animate-pop-in overflow-hidden rounded-2xl border-2" style={{ borderColor: color, background: color }}>
      <p className="px-2 py-1.5 text-center text-[13px] font-extrabold uppercase tracking-[0.8px] text-white dark:text-[#131f24]">{label}</p>
      <div className="flex items-center justify-center gap-2 rounded-xl bg-bg px-2 py-4 text-[20px] font-extrabold" style={{ color }}>
        {icon}
        {value}
      </div>
    </div>
  );
}

function Footer({ children }: { children: ReactNode }) {
  return (
    <div className="border-t-2 border-line">
      <div className="mx-auto flex max-w-[1000px] items-center justify-between gap-4 px-4 py-6 sm:px-10 sm:py-8">{children}</div>
    </div>
  );
}

export function CompleteScreen({
  reward,
  accuracy,
  durationMs,
  perfect,
  isPractice,
  heading,
  onContinue,
  onReview,
}: {
  reward: LessonReward;
  accuracy: number;
  durationMs: number;
  perfect: boolean;
  isPractice: boolean;
  /** Overrides the default heading (e.g. "Challenge complete!"). */
  heading?: string;
  onContinue: () => void;
  onReview: () => void;
}) {
  useEffect(() => playSound("complete"), []);
  const speedLabel = durationMs < 90_000 ? "Speedy" : durationMs < 180_000 ? "Quick" : "Committed";
  const accLabel = accuracy === 100 ? "Amazing" : accuracy >= 80 ? "Good" : "Nice try";
  return (
    <div className="flex min-h-dvh flex-col">
      <Confetti />
      <div className="flex flex-1 flex-col items-center justify-center px-4 py-10 text-center">
        <div className="mt-14">
          <MascotCompanion
            size={180}
            reaction={{
              mood: "cheer",
              motion: "celebrate",
              message: perfect ? "Perfekt! Not a single mistake!" : isPractice ? "Weiter so! Practice pays off." : "Super gemacht! (Great job!)",
            }}
          />
        </div>
        <h1 className="mt-6 text-[28px] font-extrabold text-duo-yellow sm:text-[32px]">
          {heading ?? (perfect ? "Perfect lesson!" : isPractice ? "Practice complete!" : "Lesson complete!")}
        </h1>
        {reward.boosted && (
          <p className="mt-2 rounded-full bg-duo-purple px-3 py-1 text-sm font-extrabold uppercase tracking-[0.8px] text-white">
            2× XP boost applied
          </p>
        )}
        {reward.heartGained && (
          <p className="mt-2 flex items-center gap-2 font-extrabold text-duo-red">
            <HeartIcon size={22} /> +1 heart earned
          </p>
        )}
        <div className="mt-8 flex w-full max-w-[460px] gap-3 sm:gap-4">
          <StatCard label="Total XP" color="var(--yellow)" icon={<BoltIcon size={22} />} value={String(reward.xp)} />
          <StatCard label={speedLabel} color="var(--blue)" icon={<ClockIcon size={22} />} value={formatDuration(durationMs)} />
          <StatCard label={accLabel} color="var(--green)" icon={<TargetIcon size={22} />} value={`${accuracy}%`} />
        </div>
      </div>
      <Footer>
        <Button variant="outline" className="hidden sm:inline-flex" onClick={onReview}>
          Review lesson
        </Button>
        <Button className="w-full sm:w-[150px]" onClick={onContinue} autoFocus>
          Continue
        </Button>
      </Footer>
    </div>
  );
}

const WEEK = ["Su", "Mo", "Tu", "We", "Th", "Fr", "Sa"];

export function StreakScreen({ streak, onContinue }: { streak: number; onContinue: () => void }) {
  const { activeDays, today } = useAppState(); // learner-local date from the server
  const dow = dayOfWeek(today);
  useEffect(() => playSound("chest"), []);
  return (
    <div className="flex min-h-dvh flex-col">
      <div className="flex flex-1 flex-col items-center justify-center px-4 py-10 text-center">
        <div className="relative">
          <FlameIcon size={150} className="animate-flicker" />
        </div>
        <p className="mt-2 text-[96px] font-black leading-none text-duo-orange">{streak}</p>
        <p className="text-[28px] font-extrabold text-duo-orange">day streak!</p>
        <div className="mt-8 w-full max-w-[380px] rounded-2xl border-2 border-line p-5">
          <div className="flex justify-between">
            {WEEK.map((d, i) => {
              const key = addDays(today, i - dow);
              const done = activeDays.includes(key);
              return (
                <div key={d} className="flex flex-col items-center gap-2">
                  <span className={cn("text-sm font-extrabold", key === today ? "text-duo-orange" : "text-muted")}>{d}</span>
                  <span
                    className={cn(
                      "flex h-9 w-9 items-center justify-center rounded-full",
                      done ? "bg-duo-orange" : "bg-locked",
                      key === today && "animate-pop-in",
                    )}
                  >
                    {done && (
                      <svg width="18" height="18" viewBox="0 0 24 24" aria-hidden>
                        <path d="m5 12.5 4.5 4.5L19 7.5" stroke="#fff" strokeWidth="3.5" fill="none" strokeLinecap="round" strokeLinejoin="round" />
                      </svg>
                    )}
                  </span>
                </div>
              );
            })}
          </div>
          <p className="mt-4 border-t-2 border-line pt-4 text-[17px] text-muted-strong dark:text-ink">
            {streak === 1
              ? "You started a new streak! Practice each day to build it up."
              : "Great work! Practice each day so your streak won't reset."}
          </p>
        </div>
      </div>
      <Footer>
        <span />
        <Button className="w-full sm:w-[150px]" onClick={onContinue} autoFocus>
          Continue
        </Button>
      </Footer>
    </div>
  );
}

export function TimeUpScreen({ solved, total, onRetry, onQuit }: { solved: number; total: number; onRetry: () => void; onQuit: () => void }) {
  return (
    <div className="flex min-h-dvh flex-col items-center justify-center px-4 py-10 text-center">
      <Mascot mood="sad" size={170} />
      <h1 className="mt-6 text-[28px] font-extrabold text-ink-strong">Time&apos;s up!</h1>
      <p className="mt-2 max-w-sm text-[17px] text-muted-strong dark:text-ink">
        You answered {solved} of {total} in time. No hearts lost. Try again to earn the XP!
      </p>
      <div className="mt-8 flex w-full max-w-sm flex-col gap-3">
        <Button onClick={onRetry}>Try again</Button>
        <Button variant="ghost" onClick={onQuit} className="text-muted!">
          Back to practice
        </Button>
      </div>
    </div>
  );
}

export function OutOfHeartsScreen({
  onRefill,
  onPractice,
  onQuit,
}: {
  onRefill: () => void;
  onPractice: () => void;
  onQuit: () => void;
}) {
  const s = useAppState();
  const { gems } = s;
  const cost = shopPrice(s, "refill");
  return (
    <div className="flex min-h-dvh flex-col items-center justify-center px-4 py-10 text-center">
      <Mascot mood="sad" size={170} />
      <h1 className="mt-6 text-[28px] font-extrabold text-ink-strong">You ran out of hearts!</h1>
      <p className="mt-2 max-w-sm text-[17px] text-muted-strong dark:text-ink">
        Refill your hearts with gems or practice to earn hearts back. You have {gems} gems.
      </p>
      <div className="my-6 flex gap-2">
        {Array.from({ length: 5 }, (_, i) => (
          <HeartIcon key={i} size={34} filled={false} className="animate-shake" />
        ))}
      </div>
      <div className="flex w-full max-w-sm flex-col gap-3">
        <Button variant="secondary" onClick={onRefill} disabled={gems < cost}>
          Refill hearts
          <span className="flex items-center gap-1">
            <GemIcon size={18} />
            {cost}
          </span>
        </Button>
        <Button variant="outline" onClick={onPractice}>
          Practice to earn hearts
        </Button>
        <Button variant="ghost" onClick={onQuit} className="text-muted!">
          No thanks
        </Button>
      </div>
    </div>
  );
}

export function QuitModal({ open, onStay, onQuit }: { open: boolean; onStay: () => void; onQuit: () => void }) {
  return (
    <Modal open={open} onClose={onStay} showClose={false} className="max-w-[440px]">
      <div className="flex flex-col items-center text-center">
        <Mascot mood="sad" size={120} />
        <h2 className="mt-4 text-2xl font-extrabold text-ink-strong">Wait, don&apos;t go!</h2>
        <p className="mt-2 text-[17px] text-muted-strong dark:text-ink">You&apos;ll lose your progress if you quit now</p>
        <Button className="mt-6 w-full" variant="secondary" onClick={onStay} autoFocus>
          Keep learning
        </Button>
        <Button variant="ghost" className="mt-3 w-full text-duo-red!" onClick={onQuit}>
          End session
        </Button>
      </div>
    </Modal>
  );
}
