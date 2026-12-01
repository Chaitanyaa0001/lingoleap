"use client";

import Link from "next/link";
import { useState, type ReactNode } from "react";
import { useAppState } from "@/lib/store";
import type { Quest } from "@/lib/types";
import { cn } from "@/lib/utils";
import { BoltIcon, BookIcon, ClockIcon, LeagueBadge, QuestsIcon, TargetIcon } from "../icons";
import { Mascot } from "../Mascot";
import { Button } from "../ui/Button";
import { Card, Modal, ProgressBar } from "../ui/primitives";
import { StatsBar } from "./StatsBar";
import { StateGate } from "../StateGate";
import { FOOTER_LINKS } from "../landing/SiteFooter";

/** Two-column page: main content + sticky right rail (hidden < lg). */
export function PageColumns({ children, rail, wide }: { children: ReactNode; rail?: ReactNode; wide?: boolean }) {
  return (
    <StateGate>
    <div className="mx-auto flex w-full max-w-[1056px] justify-center gap-12 px-4 sm:px-6">
      <div className={cn("min-w-0 flex-1 pb-12 pt-6", wide ? "max-w-[720px]" : "max-w-[600px]")}>{children}</div>
      <aside className="hidden w-[368px] shrink-0 lg:block">
        <div className="sticky top-0 flex flex-col gap-6 pb-8 pt-6">
          <StatsBar />
          {rail ?? <DefaultRail />}
          <FooterLinks />
        </div>
      </aside>
    </div>
    </StateGate>
  );
}

export function DefaultRail() {
  return (
    <>
      <ProCard />
      <LeagueCard />
      <DailyQuestsCard />
    </>
  );
}

export function ProCard() {
  const [open, setOpen] = useState(false);
  return (
    <Card className="relative overflow-hidden">
      <span className="inline-block -skew-x-12 rounded-md bg-gradient-to-r from-[#26ff55] via-[#14c8ff] to-[#a259ff] px-2.5 py-0.5 text-sm font-black italic tracking-wide text-white">
        MAX
      </span>
      <div className="flex gap-3">
        <div className="flex-1">
          <h2 className="mt-3 text-[19px] font-extrabold text-ink-strong">Try Max for free</h2>
          <p className="mt-2 text-[17px] leading-snug text-muted-strong dark:text-ink">
            No ads, personalized practice, and unlimited hearts!
          </p>
        </div>
        <Mascot mood="cheer" size={92} className="-mr-2 -mt-4 shrink-0" />
      </div>
      <Button variant="super" className="mt-5 w-full" onClick={() => setOpen(true)}>
        Start my free 2 weeks
      </Button>
      <Modal open={open} onClose={() => setOpen(false)}>
        <div className="text-center">
          <Mascot mood="wave" size={110} className="mx-auto" />
          <h3 className="mt-3 text-2xl font-extrabold text-ink-strong">Max is coming soon</h3>
          <p className="mt-2 text-muted-strong dark:text-ink">
            Subscriptions aren&apos;t available yet. Until then, enjoy everything for free!
          </p>
          <Button className="mt-6 w-full" onClick={() => setOpen(false)}>
            Sounds good
          </Button>
        </div>
      </Modal>
    </Card>
  );
}

export function LeagueCard() {
  const { league: summary } = useAppState();
  const { league, rank } = summary;
  const zone = summary.zone === "promotion" ? "promo" : summary.zone === "demotion" ? "demo" : "safe";
  return (
    <Card>
      <div className="mb-4 flex items-center justify-between">
        <h2 className="text-[22px] font-extrabold text-ink-strong">{league.name} League</h2>
        <Link href="/leaderboard" className="text-[15px] font-extrabold uppercase tracking-[0.8px] text-duo-blue hover:brightness-110">
          View league
        </Link>
      </div>
      <div className="flex items-center gap-4">
        <div className="relative shrink-0">
          <LeagueBadge color={league.color} dark={league.dark} size={64} />
          {zone === "demo" && (
            <span className="absolute -bottom-1 -right-1 flex h-6 w-6 items-center justify-center rounded-full border-2 border-bg bg-duo-red text-sm font-black text-white">
              !
            </span>
          )}
        </div>
        <div>
          <p className="text-[19px] font-extrabold text-ink-strong">
            You&apos;re ranked <span className={zone === "demo" ? "text-duo-red" : zone === "promo" ? "text-duo-green" : ""}>#{rank || "–"}</span>
          </p>
          <p className="mt-1 text-[17px] text-muted-strong dark:text-ink">
            {zone === "promo"
              ? "You're in the promotion zone!"
              : zone === "demo"
                ? "You moved down to the demotion zone!"
                : "Earn more XP to reach the promotion zone."}
          </p>
        </div>
      </div>
    </Card>
  );
}

const QUEST_ICONS: Record<Quest["icon"], ReactNode> = {
  bolt: <BoltIcon size={38} />,
  target: <TargetIcon size={38} />,
  book: <BookIcon size={38} />,
  clock: <ClockIcon size={38} />,
};

export function QuestRow({ quest, large }: { quest: Quest; large?: boolean }) {
  const { goal, progress: value, claimed } = quest;
  return (
    <div className={cn("flex items-center gap-4", large && "py-5")}>
      <span className="shrink-0">{QUEST_ICONS[quest.icon]}</span>
      <div className="min-w-0 flex-1">
        <p className="mb-3 text-[17px] font-extrabold text-ink-strong">{quest.title}</p>
        <div className="flex items-center">
          <ProgressBar value={value} max={goal} height={18} label={`${value} / ${goal}`} className="z-0 -mr-3" />
          <QuestsIcon size={36} className={cn("relative z-10 shrink-0", claimed && "opacity-40")} />
        </div>
      </div>
    </div>
  );
}

export function DailyQuestsCard() {
  const s = useAppState();
  return (
    <Card>
      <div className="mb-5 flex items-center justify-between">
        <h2 className="text-[22px] font-extrabold text-ink-strong">Daily Quests</h2>
        <Link href="/quests" className="text-[15px] font-extrabold uppercase tracking-[0.8px] text-duo-blue hover:brightness-110">
          View all
        </Link>
      </div>
      <QuestRow quest={s.quests[0]} />
    </Card>
  );
}

export function FooterLinks() {
  return (
    <nav aria-label="Footer" className="flex flex-wrap justify-center gap-x-4 gap-y-3 px-2 text-[13px] font-extrabold uppercase tracking-[0.5px] text-muted">
      <Link href="/" className="hover:text-muted-strong">
        Home
      </Link>
      {FOOTER_LINKS.map((l) => (
        <Link key={l.href} href={l.href} className="hover:text-muted-strong">
          {l.label}
        </Link>
      ))}
    </nav>
  );
}
