"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { useNow } from "@/lib/clock";
import { playSound } from "@/lib/media";
import { courseProgress, refillHearts, shopPrice, useAppState, useCourses } from "@/lib/store";
import { addDays, cn, dayOfWeek, formatHoursLeft } from "@/lib/utils";
import { BoltIcon, ChestArt, Flag, FlameIcon, GemIcon, HeartIcon, SnowflakeIcon } from "../icons";
import { ComingSoonLanguages } from "../ComingSoonLanguages";
import { Popover, ProgressBar, toast } from "../ui/primitives";

export function StatsBar({ className }: { className?: string }) {
  const s = useAppState();
  const active = s.practicedToday;
  return (
    <div className={cn("flex items-center justify-between", className)}>
      <Popover label="Courses" align="left" width={300} trigger={<CourseTrigger />}>
        <CourseMenu />
      </Popover>
      <Popover label="Streak" width={380} trigger={
        <>
          <FlameIcon size={24} active={active} />
          <span className={active ? "text-duo-orange" : "text-muted"}>{s.streak}</span>
        </>
      }>
        <StreakPanel />
      </Popover>
      <Popover label="XP" width={340} trigger={
        <>
          <BoltIcon size={24} />
          <span className="text-duo-yellow">{s.xp}</span>
        </>
      }>
        <XpPanel />
      </Popover>
      <Popover label="Gems" width={340} trigger={
        <>
          <GemIcon size={26} />
          <span className="text-duo-blue">{s.gems}</span>
        </>
      }>
        <GemsPanel />
      </Popover>
      <Popover label="Hearts" align="right" width={400} trigger={
        <>
          <HeartIcon size={26} filled={s.hearts > 0} />
          <span className={s.hearts > 0 ? "text-duo-red" : "text-muted"}>{s.hearts}</span>
        </>
      }>
        <HeartsPanel />
      </Popover>
    </div>
  );
}

/** Flag + course score (words learned), like the reference's "🇺🇸 60". */
function CourseTrigger() {
  const s = useAppState();
  return (
    <>
      <Flag code={s.activeCourse} width={32} />
      <span className="text-muted-strong dark:text-ink">{courseProgress(s).wordsLearned}</span>
    </>
  );
}

/* ------------------------------------------------------------------ */

/** The learner's (only) course: English → German, with overall progress. */
function CourseMenu() {
  const s = useAppState();
  const course = useCourses()[s.activeCourse];
  const p = courseProgress(s);
  if (!course) return null;
  const lessons = course.units.flatMap((u) => u.nodes).filter((n) => n.kind !== "chest");
  const total = lessons.reduce((a, n) => a + n.levels, 0);
  const done = lessons.reduce((a, n) => a + Math.min(n.levels, p.levels[n.id] ?? 0), 0);
  return (
    <div className="p-5">
      <p className="text-[13px] font-extrabold uppercase tracking-[0.8px] text-muted">My course</p>
      <div className="mt-3 flex items-center gap-4">
        <Flag code={course.id} width={48} />
        <div className="min-w-0">
          <p className="text-[19px] font-extrabold text-ink-strong">{course.language}</p>
          <p className="text-[15px] font-bold text-muted-strong dark:text-muted">For English speakers</p>
        </div>
      </div>
      <ProgressBar value={done} max={total} height={12} color="var(--green)" className="mt-4" />
      <div className="mt-2 flex justify-between text-[13px] font-extrabold uppercase tracking-[0.5px] text-muted">
        <span>{p.wordsLearned} words learned</span>
        <span>
          {p.unitsCompleted}/{course.units.length} units
        </span>
      </div>
      <p className="mt-5 text-[13px] font-extrabold uppercase tracking-[0.8px] text-muted">More languages</p>
      <ComingSoonLanguages className="mt-1 max-h-[220px] overflow-y-auto pr-1" />
    </div>
  );
}

/* ------------------------------------------------------------------ */

/** Total XP and today's progress towards the daily goal (learner-local day). */
export function XpPanel() {
  const s = useAppState();
  const today = s.xpByDay[s.today] ?? 0;
  const goal = s.settings.dailyGoal;
  const reached = today >= goal;
  return (
    <div className="p-5">
      <div className="flex items-center gap-4">
        <GoalRing value={today} max={goal} />
        <div className="min-w-0">
          <p className="text-[13px] font-extrabold uppercase tracking-[0.8px] text-muted">Daily goal</p>
          <p className="text-[19px] font-extrabold text-ink-strong">
            {Math.min(today, goal)} / {goal} XP
          </p>
          <p className="text-[15px] text-muted-strong dark:text-ink">{reached ? "Goal reached. Great work!" : `${goal - today} XP to go today`}</p>
        </div>
      </div>
      <div className="mt-4 grid grid-cols-2 gap-3">
        <div className="rounded-xl border-2 border-line px-3 py-2">
          <p className="text-[19px] font-extrabold text-ink-strong">{s.xp}</p>
          <p className="text-[13px] font-bold text-muted">Total XP</p>
        </div>
        <div className="rounded-xl border-2 border-line px-3 py-2">
          <p className="text-[19px] font-extrabold text-ink-strong">{s.weeklyXp}</p>
          <p className="text-[13px] font-bold text-muted">XP this week</p>
        </div>
      </div>
      <Link href="/settings#goal" className="mt-4 block text-center text-[15px] font-extrabold uppercase tracking-[0.8px] text-duo-blue hover:brightness-110">
        Change daily goal
      </Link>
    </div>
  );
}

function GoalRing({ value, max }: { value: number; max: number }) {
  const r = 26;
  const c = 2 * Math.PI * r;
  const f = Math.min(1, value / max);
  return (
    <span className="relative flex h-16 w-16 shrink-0 items-center justify-center">
      <svg width="64" height="64" viewBox="0 0 64 64" className="absolute inset-0" aria-hidden>
        <circle cx="32" cy="32" r={r} stroke="var(--locked)" strokeWidth="8" fill="none" />
        {f > 0 && (
          <circle cx="32" cy="32" r={r} stroke="var(--yellow)" strokeWidth="8" fill="none" strokeLinecap="round"
            strokeDasharray={c} strokeDashoffset={c * (1 - f)} transform="rotate(-90 32 32)" className="transition-[stroke-dashoffset] duration-700" />
        )}
      </svg>
      <BoltIcon size={26} />
    </span>
  );
}

/* ------------------------------------------------------------------ */

const WEEK = ["S", "M", "T", "W", "T", "F", "S"];

export function StreakPanel() {
  const s = useAppState();
  // "today" is the learner's local date, computed by the server.
  const today = s.today;
  const dow = dayOfWeek(today);
  const days = WEEK.map((label, i) => {
    const key = addDays(today, i - dow);
    return {
      label,
      key,
      isToday: key === today,
      done: s.activeDays.includes(key),
      frozen: s.frozenDays.includes(key),
    };
  });
  const active = s.practicedToday;
  return (
    <div>
      <div className="bg-bg-soft/60 p-5 dark:bg-bg-soft">
        <div className="flex items-start justify-between gap-4">
          <div>
            <h3 className={cn("text-2xl font-extrabold", active ? "text-duo-orange" : "text-ink-strong")}>
              {s.streak} day streak
            </h3>
            <p className="mt-2 text-[17px] font-semibold text-muted-strong dark:text-ink">
              {active
                ? "You extended your streak today! Come back tomorrow to keep it going."
                : s.streak > 0
                  ? "Do a lesson today to extend your streak!"
                  : "Do a lesson today to start a new streak!"}
            </p>
          </div>
          <FlameIcon size={64} active={active} className={active ? "animate-flicker shrink-0" : "shrink-0"} />
        </div>
        <div className="mt-5 flex justify-between rounded-2xl border-2 border-line bg-bg px-4 py-3">
          {days.map((d) => (
            <div key={d.key} className="flex flex-col items-center gap-2">
              <span className={cn("text-[15px] font-extrabold", d.isToday ? "text-duo-orange" : "text-muted")}>
                {d.label}
              </span>
              <span
                className={cn(
                  "flex h-8 w-8 items-center justify-center rounded-full",
                  d.done ? "bg-duo-orange" : d.frozen ? "bg-duo-blue" : "bg-locked",
                )}
              >
                {(d.done || d.frozen) && (
                  <svg width="16" height="16" viewBox="0 0 24 24" aria-hidden>
                    <path d="m5 12.5 4.5 4.5L19 7.5" stroke="#fff" strokeWidth="3.5" fill="none" strokeLinecap="round" strokeLinejoin="round" />
                  </svg>
                )}
              </span>
            </div>
          ))}
        </div>
      </div>
      <div className="space-y-3 p-5">
        <div className="flex items-center gap-4 rounded-2xl border-2 border-line p-4">
          <SnowflakeIcon size={44} className="shrink-0" />
          <div className="flex-1">
            <p className="text-[17px] font-extrabold text-ink-strong">Streak Freeze</p>
            <p className="text-[15px] text-muted-strong dark:text-ink">
              {s.streakFreezes} equipped · protects your streak if you miss a day
            </p>
          </div>
        </div>
        <Link
          href="/shop"
          className="flex h-12 items-center justify-center rounded-2xl bg-duo-blue text-[15px] font-extrabold uppercase tracking-[0.8px] text-white shadow-[0_4px_0_var(--blue-dark)] active:translate-y-[4px] active:shadow-none dark:text-[#131f24]"
        >
          View more
        </Link>
      </div>
    </div>
  );
}

function GemsPanel() {
  const { gems } = useAppState();
  return (
    <div className="flex items-center gap-5 p-5">
      <div className="relative shrink-0">
        <ChestArt size={88} />
        <GemIcon size={26} className="absolute left-5 top-2" />
        <GemIcon size={20} className="absolute right-5 top-3" />
      </div>
      <div>
        <h3 className="text-2xl font-extrabold text-ink-strong">Gems</h3>
        <p className="mt-1 text-[17px] text-muted-strong dark:text-ink">You have {gems} gems</p>
        <Link href="/shop" className="mt-2 inline-block text-[15px] font-extrabold uppercase tracking-[0.8px] text-duo-blue">
          Go to shop
        </Link>
      </div>
    </div>
  );
}

export function HeartsPanel() {
  const s = useAppState();
  const now = useNow();
  const router = useRouter();
  const [buying, setBuying] = useState(false);
  const full = s.hearts >= s.maxHearts;
  const refillCost = shopPrice(s, "refill");
  const row = "flex h-14 w-full items-center gap-4 rounded-2xl border-2 border-b-4 border-line px-4 text-left text-[15px] font-extrabold uppercase tracking-[0.8px] text-ink-strong transition-colors hover:bg-hover active:translate-y-[2px] active:border-b-2 disabled:opacity-50";
  return (
    <div className="p-5 text-center">
      <h3 className="text-2xl font-extrabold text-ink-strong">Hearts</h3>
      <div className="my-4 flex justify-center gap-2">
        {Array.from({ length: s.maxHearts }, (_, i) => (
          <HeartIcon key={i} size={34} filled={i < s.hearts} />
        ))}
      </div>
      <p className="text-xl font-extrabold text-ink-strong">
        {full ? (
          "You have full hearts"
        ) : (
          <>
            Next heart in <span className="text-duo-red">{now && s.nextHeartAt ? formatHoursLeft(s.nextHeartAt - now.getTime()) : "…"}</span>
          </>
        )}
      </p>
      <p className="mb-4 mt-1 text-[17px] text-muted-strong dark:text-ink">
        {s.hearts === 0 ? "You have no hearts left! Try an option below" : "Keep on learning!"}
      </p>
      <div className="space-y-3">
        <button className={row} onClick={() => toast("LingoLeap Max is not available in this demo.")}>
          <span className="text-2xl">♾️</span>
          <span className="flex-1">Unlimited hearts</span>
          <span className="bg-gradient-to-r from-[#ff4bd8] to-[#a54bff] bg-clip-text text-transparent">Free trial</span>
        </button>
        <button
          className={row}
          disabled={full || buying}
          onClick={async () => {
            setBuying(true);
            const err = await refillHearts();
            setBuying(false);
            if (err) return toast(err, "error");
            playSound("chest");
            toast("Hearts refilled!", "success");
          }}
        >
          <HeartIcon size={26} />
          <span className="flex-1">Refill hearts</span>
          <span className="flex items-center gap-1 text-duo-blue">
            <GemIcon size={18} /> {refillCost}
          </span>
        </button>
        <button className={row} disabled={full} onClick={() => router.push("/lesson/practice")}>
          <HeartIcon size={26} />
          <span className="flex-1">Practice to earn hearts</span>
        </button>
      </div>
    </div>
  );
}
