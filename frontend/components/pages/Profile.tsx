"use client";

import Link from "next/link";
import { useState, type ReactNode } from "react";
import { api } from "@/lib/api";
import { courseProgress, useAppState, useCourses, type AppState } from "@/lib/store";
import type { CourseDef } from "@/lib/types";
import { useFetch } from "@/lib/useFetch";
import { addDays, cn, formatJoined, weekdayLabel } from "@/lib/utils";
import { Avatar } from "../Avatar";
import { BoltIcon, ChevronRightIcon, EnvelopeIcon, Flag, FlameIcon, LeagueBadge, PencilIcon, SearchIcon } from "../icons";
import { Mascot } from "../Mascot";
import { Card, ProgressBar, toast } from "../ui/primitives";

function StatTile({ icon, value, label, tag }: { icon: ReactNode; value: ReactNode; label: string; tag?: string }) {
  return (
    <div className="relative flex items-start gap-3 rounded-2xl border-2 border-line px-4 py-3">
      {tag && (
        <span className="absolute -top-3 right-3 rounded-md border-2 border-line bg-bg px-1.5 text-[11px] font-extrabold uppercase tracking-[0.5px] text-muted-strong dark:text-ink">
          {tag}
        </span>
      )}
      <span className="mt-0.5 shrink-0">{icon}</span>
      <div className="min-w-0">
        <p className="text-[20px] font-extrabold leading-tight text-ink-strong">{value}</p>
        <p className="truncate text-[15px] text-muted">{label}</p>
      </div>
    </div>
  );
}

function WeekChart({ s }: { s: AppState }) {
  const today = s.today; // learner-local date from the server
  const days = Array.from({ length: 7 }, (_, i) => addDays(today, i - 6));
  const values = days.map((d) => s.xpByDay[d] ?? 0);
  const max = Math.max(20, ...values);
  const empty = values.every((v) => v === 0);
  return (
    <div className="relative flex h-44 items-end gap-2 sm:gap-3">
      {empty && (
        <p className="absolute inset-x-0 top-8 text-center text-[15px] font-bold text-muted-strong dark:text-muted">
          No XP yet this week. Finish a lesson to start your chart!
        </p>
      )}
      {days.map((d, i) => {
        const h = (values[i] / max) * 100;
        return (
          <div key={d} className="flex h-full flex-1 flex-col items-center justify-end gap-2">
            <span className="text-xs font-extrabold text-muted">{values[i] || ""}</span>
            <div
              className={cn("w-full rounded-t-lg transition-[height] duration-700", d === today ? "bg-duo-orange" : "bg-duo-yellow")}
              style={{ height: `${Math.max(h, values[i] ? 6 : 2)}%`, opacity: values[i] ? 1 : 0.25 }}
            />
            <span className={cn("text-xs font-extrabold uppercase", d === today ? "text-duo-orange" : "text-muted")}>
              {weekdayLabel(d)}
            </span>
          </div>
        );
      })}
    </div>
  );
}

function Achievements({ s }: { s: AppState }) {
  const [showAll, setShowAll] = useState(false);
  // Re-sync whenever stats that unlock achievements change.
  const { data, error, reload } = useFetch(api.achievements, [s.xp, s.stats.lessons, s.longestStreak]);
  return (
    <>
      <div className="mb-4 mt-8 flex items-center justify-between">
        <h2 className="text-[24px] font-extrabold text-ink-strong">Achievements</h2>
        <button onClick={() => setShowAll((v) => !v)} className="text-[15px] font-extrabold uppercase tracking-[0.8px] text-duo-blue">
          {showAll ? "Show less" : "View all"}
        </button>
      </div>
      <Card className="divide-y-2 divide-line p-0">
        {error ? (
          <div className="flex items-center justify-between gap-4 p-5">
            <p className="text-[15px] font-bold text-[var(--wrong-text)]">{error}</p>
            <button onClick={reload} className="text-[15px] font-extrabold uppercase text-duo-blue">
              Retry
            </button>
          </div>
        ) : !data ? (
          Array.from({ length: 3 }, (_, i) => <div key={i} className="m-5 h-[88px] animate-pulse rounded-xl bg-bg-soft" />)
        ) : (
          (showAll ? data : data.slice(0, 3)).map((a) => (
            <div key={a.id} className="flex items-center gap-5 p-5">
              <div
                className="relative flex h-[88px] w-[72px] shrink-0 flex-col items-center justify-center rounded-xl text-[34px] shadow-[0_4px_0_rgba(0,0,0,0.15)]"
                style={{ background: a.level > 0 ? a.color : "var(--locked)" }}
              >
                <span className={a.level > 0 ? "" : "opacity-40 grayscale"}>{a.icon}</span>
                <span className="absolute bottom-1.5 text-[11px] font-extrabold uppercase text-white/90">Level {Math.max(1, a.level)}</span>
              </div>
              <div className="min-w-0 flex-1">
                <div className="flex items-center justify-between gap-2">
                  <p className="text-[19px] font-extrabold text-ink-strong">{a.title}</p>
                  <p className="text-[15px] font-bold text-muted">
                    {Math.min(a.value, a.goal)}/{a.goal}
                  </p>
                </div>
                <ProgressBar value={Math.min(a.value, a.goal)} max={a.goal} height={14} className="my-2" />
                <p className="text-[15px] text-muted-strong dark:text-ink">{a.maxed ? "All levels complete!" : a.description}</p>
              </div>
            </div>
          ))
        )}
      </Card>
    </>
  );
}

export function Profile() {
  const s = useAppState();
  const courses = useCourses();
  const { league } = s.league;

  return (
    <div>
      {/* Banner */}
      <div
        className="relative flex h-[200px] items-end justify-center overflow-hidden rounded-2xl"
        style={{ background: `color-mix(in srgb, ${s.profile.avatarColor} 22%, var(--bg-soft))` }}
      >
        <div
          className="mb-[-28px] flex h-[170px] w-[170px] items-center justify-center rounded-full border-4 border-dashed text-[80px] font-black"
          style={{ borderColor: s.profile.avatarColor, color: s.profile.avatarColor }}
        >
          {(s.profile.name[0] ?? "?").toUpperCase()}
        </div>
        <Link
          href="/settings"
          aria-label="Edit profile"
          className="absolute right-4 top-4 flex h-11 w-11 items-center justify-center rounded-xl border-2 border-b-4 border-line bg-bg text-ink transition-colors hover:bg-hover active:translate-y-[2px] active:border-b-2"
        >
          <PencilIcon size={20} />
        </Link>
      </div>

      {/* Identity */}
      <div className="flex items-start justify-between gap-4 border-b-2 border-line pb-6 pt-6">
        <div className="min-w-0">
          <h1 className="truncate text-[28px] font-extrabold text-ink-strong">
            {s.profile.name} {s.profile.status && <span className="text-2xl">{s.profile.status}</span>}
          </h1>
          <p className="text-[17px] text-muted">
            {s.profile.username}
            {s.user.isDemoLearner && (
              <span className="ml-2 rounded-md border border-line px-1.5 text-[11px] font-extrabold uppercase tracking-[0.5px]">
                Demo account
              </span>
            )}
          </p>
          <p className="mt-2 text-[17px] text-ink">Joined {formatJoined(s.profile.joinedAt)}</p>
          <div className="mt-2 flex gap-6 text-[17px] font-extrabold text-duo-blue">
            <span>{s.social.following.length} Following</span>
            <span>{s.social.followers} Followers</span>
          </div>
        </div>
        <div className="flex shrink-0 gap-2 pt-12">
          {s.courses.map((c) => (
            <Flag key={c} code={c} width={40} />
          ))}
        </div>
      </div>

      {/* Statistics */}
      <h2 className="mb-4 mt-8 text-[24px] font-extrabold text-ink-strong">Statistics</h2>
      <div className="grid grid-cols-2 gap-4">
        <StatTile icon={<FlameIcon size={26} active={s.streak > 0} />} value={s.streak} label="Day streak" />
        <StatTile icon={<BoltIcon size={26} />} value={s.xp} label="Total XP" />
        <StatTile icon={<LeagueBadge color={league.color} dark={league.dark} size={28} />} value={league.name} label="Current league" />
        <StatTile icon={<span className="text-2xl">🏅</span>} value={s.stats.top3} label="Top 3 finishes" />
      </div>

      <Card className="mt-6">
        <h3 className="mb-4 text-[19px] font-extrabold text-ink-strong">XP this week</h3>
        <WeekChart s={s} />
      </Card>

      {/* Courses */}
      <h2 className="mb-4 mt-8 text-[24px] font-extrabold text-ink-strong">Course</h2>
      <div className="space-y-3">
        {s.courses.map((id) => {
          const c = courses[id] as CourseDef | undefined;
          if (!c) return null;
          const p = courseProgress(s, id);
          const lessons = c.units.flatMap((u) => u.nodes).filter((n) => n.kind !== "chest");
          const total = lessons.reduce((a, n) => a + n.levels, 0);
          const done = lessons.reduce((a, n) => a + Math.min(n.levels, p.levels[n.id] ?? 0), 0);
          return (
            <div key={id} className="flex items-center gap-4 rounded-2xl border-2 border-line p-4">
              <Flag code={id} width={48} />
              <div className="flex-1">
                <div className="flex justify-between">
                  <p className="text-[17px] font-extrabold text-ink-strong">{c.language}</p>
                  <p className="text-[15px] font-bold text-muted">{p.wordsLearned} words</p>
                </div>
                <ProgressBar value={done} max={total} height={12} color="var(--green)" className="mt-2" />
              </div>
            </div>
          );
        })}
      </div>

      <Achievements s={s} />
    </div>
  );
}

export function FriendsRail() {
  const { social } = useAppState();
  const [tab, setTab] = useState<"following" | "followers">("following");
  const list = tab === "following" ? social.following : social.following.slice(0, social.followers);
  const row = "flex w-full items-center gap-4 rounded-xl px-2 py-3 text-left transition-colors hover:bg-hover";
  return (
    <>
      <Card className="p-0">
        <div className="flex border-b-2 border-line">
          {(["following", "followers"] as const).map((t) => (
            <button
              key={t}
              onClick={() => setTab(t)}
              className={cn(
                "-mb-[2px] flex-1 border-b-2 py-4 text-[15px] font-extrabold uppercase tracking-[0.8px] transition-colors",
                tab === t ? "border-duo-blue text-duo-blue" : "border-transparent text-ink-strong hover:text-muted-strong",
              )}
            >
              {t}
            </button>
          ))}
        </div>
        <div className="p-4">
          {list.length ? (
            list.map((f) => (
              <div key={f.id} className={row}>
                <Avatar name={f.name} color={f.avatarColor} size={48} />
                <div className="flex-1">
                  <p className="font-extrabold text-ink-strong">
                    {f.name}
                    {f.isDemo && (
                      <span className="ml-2 rounded-md border border-line px-1 align-middle text-[10px] font-extrabold uppercase text-muted">
                        demo
                      </span>
                    )}
                  </p>
                  <p className="text-[15px] text-muted">{f.xp} XP</p>
                </div>
              </div>
            ))
          ) : (
            <div className="flex flex-col items-center p-6 text-center">
              <Mascot mood="wave" size={100} />
              <p className="mt-3 text-muted-strong">Learning is more fun and effective when you connect with others.</p>
            </div>
          )}
        </div>
      </Card>
      <Card>
        <h2 className="mb-3 text-[22px] font-extrabold text-ink-strong">Add friends</h2>
        <button className={row} onClick={() => toast("Friend search needs real accounts, which this demo doesn't have yet.")}>
          <SearchIcon size={40} />
          <span className="flex-1 text-[17px] font-extrabold text-ink-strong">Find friends</span>
          <ChevronRightIcon size={20} className="text-muted" />
        </button>
        <button
          className={row}
          onClick={() => {
            void navigator.clipboard?.writeText(window.location.origin).catch(() => {});
            toast("Invite link copied!", "success");
          }}
        >
          <EnvelopeIcon size={40} />
          <span className="flex-1 text-[17px] font-extrabold text-ink-strong">Invite friends</span>
          <ChevronRightIcon size={20} className="text-muted" />
        </button>
      </Card>
    </>
  );
}
