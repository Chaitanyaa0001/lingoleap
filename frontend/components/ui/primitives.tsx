"use client";

import { useEffect, useLayoutEffect, useRef, useState, useSyncExternalStore, type ReactNode } from "react";
import { createPortal } from "react-dom";
import { cn } from "@/lib/utils";
import { CloseIcon } from "../icons";

const noopSubscribe = () => () => {};

/** True on the client after hydration, false during SSR. */
export function useMounted(): boolean {
  return useSyncExternalStore(
    noopSubscribe,
    () => true,
    () => false,
  );
}

/* ------------------------------------------------------------------ */
/* Card                                                                */
/* ------------------------------------------------------------------ */

export function Card({ className, children }: { className?: string; children: ReactNode }) {
  return <section className={cn("rounded-2xl border-2 border-line p-6", className)}>{children}</section>;
}

export function CardHeader({ title, action }: { title: ReactNode; action?: ReactNode }) {
  return (
    <div className="mb-4 flex items-center justify-between gap-4">
      <h2 className="text-[22px] font-extrabold text-ink-strong">{title}</h2>
      {action}
    </div>
  );
}

export function TextLink({ children, onClick, className }: { children: ReactNode; onClick?: () => void; className?: string }) {
  return (
    <button
      onClick={onClick}
      className={cn("text-[15px] font-extrabold uppercase tracking-[0.8px] text-duo-blue hover:brightness-110", className)}
    >
      {children}
    </button>
  );
}

/* ------------------------------------------------------------------ */
/* Progress bar                                                        */
/* ------------------------------------------------------------------ */

export function ProgressBar({
  value,
  max,
  color = "var(--yellow)",
  height = 16,
  label,
  className,
}: {
  value: number;
  max: number;
  color?: string;
  height?: number;
  label?: ReactNode;
  className?: string;
}) {
  const pct = max > 0 ? Math.min(100, (value / max) * 100) : 0;
  return (
    <div
      className={cn("relative w-full overflow-hidden rounded-full bg-locked", className)}
      style={{ height }}
      role="progressbar"
      aria-valuenow={value}
      aria-valuemax={max}
    >
      <div
        className="relative h-full rounded-full transition-[width] duration-500 ease-out"
        style={{ width: `${pct}%`, background: color, minWidth: pct > 0 ? height : 0 }}
      >
        <div className="absolute inset-x-2 top-[22%] h-[28%] rounded-full bg-white/30" />
      </div>
      {label != null && (
        <span className="absolute inset-0 flex items-center justify-center text-[13px] font-extrabold text-muted-strong dark:text-ink">
          {label}
        </span>
      )}
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Toggle switch                                                       */
/* ------------------------------------------------------------------ */

export function Toggle({ checked, onChange, label }: { checked: boolean; onChange: (v: boolean) => void; label: string }) {
  return (
    <button
      role="switch"
      aria-checked={checked}
      aria-label={label}
      onClick={() => onChange(!checked)}
      className={cn(
        "relative h-8 w-[52px] shrink-0 rounded-full border-2 transition-colors",
        checked ? "border-duo-blue bg-duo-blue" : "border-line bg-locked",
      )}
    >
      <span
        className={cn(
          "absolute top-[2px] h-6 w-6 rounded-full bg-white shadow-[0_2px_0_rgba(0,0,0,.15)] transition-[left]",
          checked ? "left-[22px]" : "left-[2px]",
        )}
      />
    </button>
  );
}

/* ------------------------------------------------------------------ */
/* Modal                                                               */
/* ------------------------------------------------------------------ */

export function Modal({
  open,
  onClose,
  children,
  className,
  showClose = true,
}: {
  open: boolean;
  onClose: () => void;
  children: ReactNode;
  className?: string;
  showClose?: boolean;
}) {
  const mounted = useMounted();
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", onKey);
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      window.removeEventListener("keydown", onKey);
      document.body.style.overflow = prev;
    };
  }, [open, onClose]);

  if (!mounted || !open) return null;
  return createPortal(
    <div className="fixed inset-0 z-[100] flex items-center justify-center p-4">
      <div className="absolute inset-0 animate-fade-in bg-[var(--overlay)]" onClick={onClose} />
      <div
        role="dialog"
        aria-modal="true"
        className={cn(
          "relative w-full max-w-md animate-pop-in rounded-2xl border-2 border-line bg-bg p-6 shadow-[var(--shadow-pop)]",
          className,
        )}
      >
        {showClose && (
          <button
            onClick={onClose}
            aria-label="Close"
            className="absolute right-4 top-4 rounded-lg p-1 text-muted transition-colors hover:text-muted-strong"
          >
            <CloseIcon size={22} />
          </button>
        )}
        {children}
      </div>
    </div>,
    document.body,
  );
}

/* ------------------------------------------------------------------ */
/* Hover / click popover (stats bar, course switcher)                  */
/* ------------------------------------------------------------------ */

export function Popover({
  trigger,
  children,
  align = "center",
  width = 360,
  label,
}: {
  trigger: ReactNode;
  children: ReactNode;
  align?: "left" | "center" | "right";
  width?: number;
  label: string;
}) {
  const [open, setOpen] = useState(false);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const root = useRef<HTMLDivElement>(null);

  // Close when the route is hidden by <Activity> (cacheComponents).
  useLayoutEffect(() => () => setOpen(false), []);

  useEffect(() => {
    if (!open) return;
    const onDown = (e: MouseEvent) => {
      if (root.current && !root.current.contains(e.target as Node)) setOpen(false);
    };
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false);
    document.addEventListener("mousedown", onDown);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("mousedown", onDown);
      document.removeEventListener("keydown", onKey);
    };
  }, [open]);

  const enter = () => {
    if (timer.current) clearTimeout(timer.current);
    if (window.matchMedia("(hover: hover)").matches) setOpen(true);
  };
  const leave = () => {
    timer.current = setTimeout(() => setOpen(false), 120);
  };

  const pos = align === "left" ? "left-0" : align === "right" ? "right-0" : "left-1/2 -translate-x-1/2";
  const arrowPos = align === "left" ? "left-6" : align === "right" ? "right-6" : "left-1/2 -translate-x-1/2";

  return (
    <div ref={root} className="relative" onMouseEnter={enter} onMouseLeave={leave}>
      <button
        aria-label={label}
        aria-expanded={open}
        // On hover devices the panel is already open from mouseenter; a click
        // must not toggle it shut. Touch devices toggle on tap.
        onClick={() => setOpen((o) => (window.matchMedia("(hover: hover)").matches ? true : !o))}
        className={cn(
          "flex h-12 items-center gap-2 rounded-xl px-2.5 text-[17px] font-extrabold transition-colors hover:bg-hover",
          open && "bg-hover",
        )}
      >
        {trigger}
      </button>
      {open && (
        <div
          className={cn("absolute top-full z-50 pt-3", pos)}
          style={{ width: `min(${width}px, calc(100vw - 24px))` }}
        >
          <div className={cn("absolute top-[5px] h-4 w-4 rotate-45 border-l-2 border-t-2 border-line bg-bg", arrowPos)} />
          <div className="animate-pop-in overflow-hidden rounded-2xl border-2 border-line bg-bg shadow-[var(--shadow-pop)]">
            {children}
          </div>
        </div>
      )}
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Confetti                                                            */
/* ------------------------------------------------------------------ */

const CONFETTI_COLORS = ["#58cc02", "#1cb0f6", "#ffc800", "#ff4b4b", "#ce82ff", "#ff9600"];

export function Confetti({ pieces = 70 }: { pieces?: number }) {
  // Deterministic pseudo-random layout so render stays pure.
  const items = Array.from({ length: pieces }, (_, i) => {
    const r = (n: number) => ((Math.sin(i * 9301 + n * 49297) + 1) / 2) % 1;
    return {
      left: r(1) * 100,
      delay: r(2) * 1.2,
      duration: 2.4 + r(3) * 2,
      drift: (r(4) - 0.5) * 200,
      size: 6 + r(5) * 8,
      color: CONFETTI_COLORS[i % CONFETTI_COLORS.length],
      round: i % 3 === 0,
    };
  });
  return (
    <div className="pointer-events-none fixed inset-0 z-[60] overflow-hidden" aria-hidden>
      {items.map((c, i) => (
        <span
          key={i}
          className="confetti-piece"
          style={
            {
              left: `${c.left}%`,
              width: c.size,
              height: c.round ? c.size : c.size * 0.45,
              background: c.color,
              borderRadius: c.round ? "50%" : 2,
              animationDelay: `${c.delay}s`,
              animationDuration: `${c.duration}s`,
              "--drift": `${c.drift}px`,
            } as React.CSSProperties
          }
        />
      ))}
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Toasts                                                              */
/* ------------------------------------------------------------------ */

type ToastItem = { id: number; text: string; tone: "info" | "success" | "error" };
let toastId = 0;
const toastListeners = new Set<(t: ToastItem) => void>();

export function toast(text: string, tone: ToastItem["tone"] = "info") {
  const item = { id: ++toastId, text, tone };
  toastListeners.forEach((l) => l(item));
}

export function Toaster() {
  const [items, setItems] = useState<ToastItem[]>([]);
  useEffect(() => {
    const add = (t: ToastItem) => {
      setItems((s) => [...s, t]);
      setTimeout(() => setItems((s) => s.filter((x) => x.id !== t.id)), 2800);
    };
    toastListeners.add(add);
    return () => {
      toastListeners.delete(add);
    };
  }, []);
  return (
    <div className="pointer-events-none fixed bottom-24 left-1/2 z-[200] flex -translate-x-1/2 flex-col items-center gap-2 md:bottom-8">
      {items.map((t) => (
        <div
          key={t.id}
          className={cn(
            "animate-pop-in rounded-2xl border-2 px-5 py-3 text-[15px] font-extrabold shadow-[var(--shadow-pop)]",
            t.tone === "success" && "border-duo-green bg-[var(--correct-bg)] text-[var(--correct-text)]",
            t.tone === "error" && "border-duo-red bg-[var(--wrong-bg)] text-[var(--wrong-text)]",
            t.tone === "info" && "border-line bg-bg text-ink",
          )}
        >
          {t.text}
        </div>
      ))}
    </div>
  );
}
