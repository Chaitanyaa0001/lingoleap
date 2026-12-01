"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useLayoutEffect, useRef, useState, useEffect, type ComponentType } from "react";
import { errorMessage, updateSettings, useAppState } from "@/lib/store";
import { cn } from "@/lib/utils";
import {
  GearIcon,
  HomeIcon,
  LeaderboardIcon,
  MoonIcon,
  MoreIcon,
  PracticeIcon,
  QuestsIcon,
  ShopIcon,
  SoundsIcon,
  SunIcon,
} from "../icons";
import { Avatar } from "../Avatar";
import { Logo } from "../Logo";
import { toast } from "../ui/primitives";

type NavItem = { href: string; label: string; Icon: ComponentType<{ size?: number }> | null };

const NAV: NavItem[] = [
  { href: "/learn", label: "Learn", Icon: HomeIcon },
  { href: "/sounds", label: "Sounds", Icon: SoundsIcon },
  { href: "/practice", label: "Practice", Icon: PracticeIcon },
  { href: "/leaderboard", label: "Leaderboards", Icon: LeaderboardIcon },
  { href: "/quests", label: "Quests", Icon: QuestsIcon },
  { href: "/shop", label: "Shop", Icon: ShopIcon },
  { href: "/profile", label: "Profile", Icon: null },
];

function ProfileGlyph({ size = 32 }: { size?: number }) {
  const { profile } = useAppState();
  return <Avatar name={profile.name} color={profile.avatarColor} size={size} dashed />;
}

function NavLink({ item, active }: { item: NavItem; active: boolean }) {
  const Icon = item.Icon ?? ProfileGlyph;
  return (
    <Link
      href={item.href}
      title={item.label}
      className={cn(
        "group flex h-[52px] items-center gap-5 rounded-xl border-2 px-[14px] transition-colors xl:px-4",
        "justify-center xl:justify-start",
        active
          ? "border-[var(--nav-active-border)] bg-[var(--nav-active-bg)] text-[var(--nav-active-text)]"
          : "border-transparent text-muted-strong hover:bg-hover dark:text-ink",
      )}
    >
      <span className="flex h-8 w-8 shrink-0 items-center justify-center">
        <Icon size={32} />
      </span>
      <span className="hidden text-[15px] font-extrabold uppercase tracking-[0.8px] xl:inline">{item.label}</span>
    </Link>
  );
}

function MoreMenu({ compact }: { compact?: boolean }) {
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);
  const { settings } = useAppState();
  const router = useRouter();
  useLayoutEffect(() => () => setOpen(false), []);
  useEffect(() => {
    if (!open) return;
    const close = (e: MouseEvent) => ref.current && !ref.current.contains(e.target as Node) && setOpen(false);
    document.addEventListener("mousedown", close);
    return () => document.removeEventListener("mousedown", close);
  }, [open]);

  const isDark = typeof document !== "undefined" && document.documentElement.dataset.theme === "dark";
  const item = "flex w-full items-center gap-4 px-5 py-3.5 text-left text-[15px] font-extrabold uppercase tracking-[0.8px] text-muted-strong hover:bg-hover dark:text-ink";

  return (
    <div
      ref={ref}
      className="relative"
      onMouseEnter={() => window.matchMedia("(hover: hover)").matches && setOpen(true)}
      onMouseLeave={() => setOpen(false)}
    >
      <button
        onClick={() => setOpen((o) => !o)}
        title="More"
        className={cn(
          "flex h-[52px] w-full items-center gap-5 rounded-xl border-2 border-transparent px-[14px] text-muted-strong transition-colors hover:bg-hover dark:text-ink xl:px-4",
          "justify-center xl:justify-start",
          compact && "h-full flex-col gap-0 px-1",
        )}
      >
        <MoreIcon size={32} />
        {!compact && <span className="hidden text-[15px] font-extrabold uppercase tracking-[0.8px] xl:inline">More</span>}
      </button>
      {open && (
        <div
          className={cn(
            "absolute z-50 w-64 animate-pop-in overflow-hidden rounded-2xl border-2 border-line bg-bg shadow-[var(--shadow-pop)]",
            compact ? "bottom-full right-0 mb-2" : "bottom-0 left-full ml-2 xl:bottom-auto xl:left-0 xl:top-full xl:ml-0 xl:mt-1",
          )}
        >
          <button
            className={item}
            onClick={() => {
              updateSettings({ theme: isDark ? "light" : "dark" }).catch((e) => toast(errorMessage(e), "error"));
              setOpen(false);
            }}
          >
            {isDark ? <SunIcon size={22} className="text-duo-yellow" /> : <MoonIcon size={22} className="text-duo-purple" />}
            {isDark ? "Light mode" : "Dark mode"}
          </button>
          <button
            className={cn(item, "border-t-2 border-line")}
            onClick={() => {
              setOpen(false);
              router.push("/settings");
            }}
          >
            <GearIcon size={22} className="text-muted" />
            Settings
          </button>
          <div className="border-t-2 border-line px-5 py-3 text-xs font-bold text-muted">
            Theme: {settings.theme === "system" ? "System default" : settings.theme === "dark" ? "Dark" : "Light"}
          </div>
        </div>
      )}
    </div>
  );
}

export function Sidebar() {
  const pathname = usePathname();
  return (
    <aside className="fixed inset-y-0 left-0 z-40 hidden w-[88px] flex-col overflow-y-auto border-r-2 border-line bg-bg px-3 pb-4 md:flex xl:w-[280px] xl:px-4">
      <Link href="/learn" className="mb-6 mt-8 flex h-12 items-center justify-center px-2 xl:justify-start xl:px-4">
        <Logo />
      </Link>
      <nav className="flex flex-col gap-2">
        {NAV.map((item) => (
          <NavLink key={item.href} item={item} active={pathname.startsWith(item.href)} />
        ))}
        <MoreMenu />
      </nav>
    </aside>
  );
}

const MOBILE_NAV = NAV.filter((n) => ["/learn", "/practice", "/leaderboard", "/quests", "/profile"].includes(n.href));

export function MobileNav() {
  const pathname = usePathname();
  return (
    <nav className="fixed inset-x-0 bottom-0 z-40 flex h-[72px] items-stretch justify-around border-t-2 border-line bg-bg px-2 md:hidden">
      {MOBILE_NAV.map((item) => {
        const active = pathname.startsWith(item.href);
        const Icon = item.Icon ?? ProfileGlyph;
        return (
          <Link
            key={item.href}
            href={item.href}
            aria-label={item.label}
            className={cn(
              "my-2 flex flex-1 items-center justify-center rounded-xl border-2",
              active ? "border-[var(--nav-active-border)] bg-[var(--nav-active-bg)]" : "border-transparent",
            )}
          >
            <Icon size={32} />
          </Link>
        );
      })}
      <div className="my-2 flex flex-1 items-center justify-center">
        <MoreMenu compact />
      </div>
    </nav>
  );
}
