"use client";

import { Fragment } from "react";
import { api } from "@/lib/api";
import { STATUS_EMOJIS } from "@/lib/display";
import { errorMessage, updateProfile, useAppState } from "@/lib/store";
import { useFetch } from "@/lib/useFetch";
import { cn } from "@/lib/utils";
import { Mascot } from "../Mascot";
import { Button } from "../ui/Button";
import { Avatar } from "../Avatar";
import { LeagueBadge } from "../icons";
import { Card, toast } from "../ui/primitives";

const MEDALS = ["#ffc800", "#c4d3dc", "#cd7f4f"];

function Medal({ rank }: { rank: number }) {
  return (
    <svg width="32" height="36" viewBox="0 0 32 36" aria-hidden>
      <path d="M8 22 4 34l6-3 4 4 3-12M24 22l4 12-6-3-4 4-3-12" fill="#1cb0f6" opacity=".55" />
      <circle cx="16" cy="15" r="13" fill={MEDALS[rank - 1]} />
      <circle cx="16" cy="15" r="9.5" fill="#fff" opacity=".35" />
      <text x="16" y="20.5" textAnchor="middle" fontSize="15" fontWeight="900" fill="#7a5200" opacity=".85">
        {rank}
      </text>
    </svg>
  );
}

function ZoneDivider({ kind }: { kind: "promo" | "demo" }) {
  const promo = kind === "promo";
  return (
    <div className={cn("my-2 flex items-center justify-center gap-3 text-[15px] font-extrabold uppercase tracking-[0.8px]", promo ? "text-duo-green" : "text-duo-red")}>
      <svg width="16" height="16" viewBox="0 0 24 24" className={promo ? "" : "rotate-180"} aria-hidden>
        <path d="M12 3 3 13h5v8h8v-8h5L12 3Z" fill="currentColor" />
      </svg>
      {promo ? "Promotion zone" : "Demotion zone"}
      <svg width="16" height="16" viewBox="0 0 24 24" className={promo ? "" : "rotate-180"} aria-hidden>
        <path d="M12 3 3 13h5v8h8v-8h5L12 3Z" fill="currentColor" />
      </svg>
    </div>
  );
}

export function Leaderboard() {
  const s = useAppState();
  // Refetch whenever something that affects the standings changes.
  const { data, error, reload } = useFetch(api.leaderboard, [s.weeklyXp, s.profile.name, s.profile.status, s.profile.avatarColor]);

  if (error) {
    return (
      <div className="flex flex-col items-center gap-3 py-16 text-center">
        <Mascot mood="sad" size={110} />
        <p className="text-[17px] font-bold text-ink-strong">{error}</p>
        <Button variant="secondary" onClick={reload}>
          Try again
        </Button>
      </div>
    );
  }
  if (!data) return <LeaderboardSkeleton />;

  const { league, leagues, leagueIndex, promotionSpots: PROMOTION_SPOTS, demotionSpots: DEMOTION_SPOTS, daysLeft: days } = data;
  const board = data.users;

  return (
    <div>
      {/* League badges */}
      <div className="flex items-center justify-center gap-2 sm:gap-4">
        {leagues.map((l, i) => {
          const current = i === leagueIndex;
          return (
            <LeagueBadge
              key={l.id}
              color={l.color}
              dark={l.dark}
              locked={i > leagueIndex}
              className={current ? "h-20 w-20 sm:h-24 sm:w-24" : "h-12 w-12 sm:h-[60px] sm:w-[60px]"}
            />
          );
        })}
      </div>
      <h1 className="mt-4 text-center text-[26px] font-extrabold text-ink-strong">{league.name} League</h1>
      <p className="mt-2 text-center text-[17px] text-muted-strong dark:text-ink">
        Top {PROMOTION_SPOTS} advance to the next league
      </p>
      <p className="mt-1 text-center text-[17px] font-extrabold text-duo-yellow">
        {days} day{days > 1 ? "s" : ""}
      </p>
      {data.simulated && (
        <p className="mt-3 text-center text-[13px] font-bold text-muted">
          Demo league: the other learners are simulated accounts, marked “demo”.
        </p>
      )}

      <div className="mt-6 border-t-2 border-line pt-3">
        {board.map((u, i) => {
          const rank = i + 1;
          return (
            <Fragment key={u.id}>
              {rank === board.length - DEMOTION_SPOTS + 1 && <ZoneDivider kind="demo" />}
              <div
                className={cn(
                  "flex items-center gap-3 rounded-2xl px-3 py-3 transition-colors sm:gap-4 sm:px-5",
                  u.isMe ? "bg-[var(--nav-active-bg)]" : "hover:bg-hover",
                )}
              >
                <span className="flex w-8 shrink-0 justify-center">
                  {rank <= 3 ? (
                    <Medal rank={rank} />
                  ) : (
                    <span
                      className={cn(
                        "text-[17px] font-extrabold",
                        rank <= PROMOTION_SPOTS ? "text-duo-green" : rank > board.length - DEMOTION_SPOTS ? "text-duo-red" : "text-muted",
                      )}
                    >
                      {rank}
                    </span>
                  )}
                </span>
                <Avatar name={u.name} color={u.avatarColor} emoji={u.avatarEmoji ?? undefined} size={52} status={u.status} />
                <span className={cn("min-w-0 flex-1 truncate text-[17px] font-extrabold", u.isMe ? "text-[var(--nav-active-text)]" : "text-ink-strong")}>
                  {u.name}
                  {u.isMe && <span className="ml-2 text-sm font-bold text-muted">(you)</span>}
                  {u.isDemo && (
                    <span className="ml-2 rounded-md border border-line px-1 align-middle text-[10px] font-extrabold uppercase tracking-[0.5px] text-muted">
                      demo
                    </span>
                  )}
                </span>
                <span className="shrink-0 text-[17px] font-semibold text-muted-strong dark:text-ink">{u.xp} XP</span>
              </div>
              {rank === PROMOTION_SPOTS && <ZoneDivider kind="promo" />}
            </Fragment>
          );
        })}
      </div>
    </div>
  );
}

export function StatusCard() {
  const { profile } = useAppState();
  return (
    <Card>
      <h2 className="text-[22px] font-extrabold text-ink-strong">Set your status</h2>
      <div className="relative mx-auto my-6 w-fit">
        <Avatar name={profile.name} color={profile.avatarColor} size={88} dashed />
        <span className="absolute -right-5 -top-3 flex h-12 w-12 items-center justify-center rounded-full border-2 border-line bg-bg text-2xl">
          {profile.status ?? "🙂"}
        </span>
        <span className="absolute bottom-1 right-1 h-3.5 w-3.5 rounded-full border-2 border-bg bg-duo-green" />
      </div>
      <div className="grid grid-cols-6 gap-2">
        {STATUS_EMOJIS.map((e) => (
          <button
            key={e}
            onClick={() => updateProfile({ status: profile.status === e ? null : e }).catch((err) => toast(errorMessage(err), "error"))}
            aria-label={`Set status ${e}`}
            className={cn(
              "flex aspect-square items-center justify-center rounded-xl border-2 border-b-4 text-2xl transition-colors active:translate-y-[2px] active:border-b-2",
              profile.status === e ? "border-[var(--select-border)] bg-[var(--select-bg)]" : "border-line hover:bg-hover",
            )}
          >
            {e}
          </button>
        ))}
      </div>
    </Card>
  );
}

function LeaderboardSkeleton() {
  return (
    <div aria-busy="true">
      <div className="flex justify-center gap-4">
        {[48, 48, 96, 48, 48].map((w, i) => (
          <div key={i} className="animate-pulse rounded-2xl bg-locked" style={{ width: w, height: w }} />
        ))}
      </div>
      <div className="mx-auto mt-5 h-7 w-48 animate-pulse rounded-lg bg-locked" />
      <div className="mt-8 space-y-3">
        {Array.from({ length: 8 }, (_, i) => (
          <div key={i} className="h-[72px] animate-pulse rounded-2xl bg-bg-soft" />
        ))}
      </div>
    </div>
  );
}
