"use client";

import { useState } from "react";
import { useNow } from "@/lib/clock";
import { SHOP_DISPLAY } from "@/lib/display";
import { playSound } from "@/lib/media";
import { boostActive, buyItem, claimQuest, errorMessage, useAppState, type AppState } from "@/lib/store";
import { cn, formatDuration } from "@/lib/utils";
import { BoltIcon, GemIcon, HeartIcon, SnowflakeIcon } from "../icons";
import { QuestRow } from "../layout/Rail";
import { Mascot } from "../Mascot";
import { Button } from "../ui/Button";
import { Card, ProgressBar, toast } from "../ui/primitives";

/* ------------------------------------------------------------------ */
/* Quests                                                              */
/* ------------------------------------------------------------------ */

function hoursUntilMidnight(now: Date): number {
  const end = new Date(now.getFullYear(), now.getMonth(), now.getDate() + 1);
  return Math.ceil((end.getTime() - now.getTime()) / 3_600_000);
}

export function Quests() {
  const s = useAppState();
  const now = useNow();
  const [claiming, setClaiming] = useState<string | null>(null);
  const done = s.quests.filter((q) => q.complete).length;
  const monthGoal = 30;
  const monthDone = Math.min(monthGoal, s.monthLessons);
  return (
    <div className="space-y-8">
      <div className="flex items-center gap-6 rounded-2xl bg-duo-purple p-6 text-white">
        <div className="flex-1">
          <p className="text-[15px] font-extrabold uppercase tracking-[0.8px] text-white/80">
            {now ? now.toLocaleDateString("en-US", { month: "long" }) : "Monthly"} challenge
          </p>
          <h1 className="mt-1 text-[26px] font-extrabold">Complete {monthGoal} lessons</h1>
          <div className="mt-4 rounded-2xl bg-white/15 p-4">
            <ProgressBar value={monthDone} max={monthGoal} color="var(--yellow)" height={18} label={`${monthDone} / ${monthGoal}`} />
          </div>
        </div>
        <Mascot mood="cheer" size={120} className="hidden shrink-0 sm:block" />
      </div>

      <section>
        <div className="mb-4 flex items-end justify-between">
          <h2 className="text-[24px] font-extrabold text-ink-strong">Daily Quests</h2>
          <span className="flex items-center gap-2 text-[15px] font-extrabold text-duo-orange">
            <svg width="18" height="18" viewBox="0 0 24 24" aria-hidden>
              <circle cx="12" cy="12" r="10" fill="currentColor" />
              <path d="M12 7v5l3 2" stroke="#fff" strokeWidth="2.4" strokeLinecap="round" fill="none" />
            </svg>
            {now ? `${hoursUntilMidnight(now)} hours` : "…"}
          </span>
        </div>
        <Card className="divide-y-2 divide-line py-1">
          {s.quests.map((q) => {
            const { complete, claimed } = q;
            return (
              <div key={q.id} className="flex flex-col gap-3 sm:flex-row sm:items-center">
                <div className="flex-1">
                  <QuestRow quest={q} large />
                </div>
                <Button
                  variant={complete && !claimed ? "golden" : "locked"}
                  disabled={!complete || claimed || claiming === q.id}
                  className="mb-4 shrink-0 sm:mb-0 sm:w-[132px]"
                  onClick={async () => {
                    setClaiming(q.id);
                    try {
                      const reward = await claimQuest(q.id);
                      playSound("chest");
                      toast(`+${reward} gems claimed!`, "success");
                    } catch (e) {
                      toast(errorMessage(e), "error");
                    } finally {
                      setClaiming(null);
                    }
                  }}
                >
                  {claimed ? "Claimed" : (
                    <>
                      <GemIcon size={18} /> {q.reward}
                    </>
                  )}
                </Button>
              </div>
            );
          })}
        </Card>
        <p className="mt-3 text-center text-[15px] font-bold text-muted">
          {done} of {s.quests.length} quests complete today
        </p>
      </section>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Shop                                                                */
/* ------------------------------------------------------------------ */

function ItemIcon({ icon }: { icon: string }) {
  if (icon === "heart") return <HeartIcon size={64} />;
  if (icon === "freeze") return <SnowflakeIcon size={64} />;
  return (
    <span className="flex h-16 w-16 items-center justify-center rounded-2xl bg-duo-purple">
      <BoltIcon size={40} />
    </span>
  );
}

type ShopItem = AppState["shop"][number] & (typeof SHOP_DISPLAY)[keyof typeof SHOP_DISPLAY];

function ShopRow({ item }: { item: ShopItem }) {
  const s = useAppState();
  const now = useNow();
  const [busy, setBusy] = useState(false);
  const status =
    item.id === "refill"
      ? s.hearts >= s.maxHearts
        ? "Full"
        : null
      : item.id === "freeze"
        ? `${s.streakFreezes} / ${s.maxStreakFreezes} equipped`
        : now && boostActive(s, now.getTime())
          ? `Active · ${formatDuration(s.boostUntil! - now.getTime())} left`
          : null;
  const disabled = (item.id === "refill" && s.hearts >= s.maxHearts) || (item.id === "freeze" && s.streakFreezes >= s.maxStreakFreezes);

  return (
    <div className="flex items-center gap-5 border-t-2 border-line py-6">
      <ItemIcon icon={item.icon} />
      <div className="min-w-0 flex-1">
        <p className="text-[19px] font-extrabold text-ink-strong">{item.title}</p>
        <p className="mt-1 text-[15px] text-muted-strong dark:text-ink">{item.description}</p>
        {status && <p className="mt-1 text-[13px] font-extrabold uppercase tracking-[0.8px] text-duo-blue">{status}</p>}
      </div>
      <Button
        variant="outline"
        disabled={disabled || busy}
        className={cn("w-[112px] shrink-0 whitespace-nowrap px-3", !disabled && s.gems < item.price && "text-muted!")}
        onClick={async () => {
          setBusy(true);
          const err = await buyItem(item.id);
          setBusy(false);
          if (err) return toast(err, "error");
          playSound("chest");
          toast(`${item.title} purchased!`, "success");
        }}
      >
        {disabled ? (
          "Equipped"
        ) : (
          <>
            <GemIcon size={18} /> {item.price}
          </>
        )}
      </Button>
    </div>
  );
}

export function Shop() {
  const { gems, shop } = useAppState();
  const items: ShopItem[] = shop.map((i) => ({ ...i, ...SHOP_DISPLAY[i.id] }));
  return (
    <div>
      <div className="mb-8 flex items-center gap-5 rounded-2xl border-2 border-line p-6">
        <GemIcon size={56} />
        <div>
          <p className="text-[15px] font-extrabold uppercase tracking-[0.8px] text-muted">Your balance</p>
          <p className="text-[32px] font-black text-duo-blue">{gems} gems</p>
        </div>
      </div>
      {(["Hearts", "Power-Ups"] as const).map((section) => (
        <section key={section} className="mb-8">
          <h2 className="mb-2 text-[24px] font-extrabold text-ink-strong">{section}</h2>
          {items.filter((i) => i.section === section).map((item) => (
            <ShopRow key={item.id} item={item} />
          ))}
        </section>
      ))}
    </div>
  );
}
