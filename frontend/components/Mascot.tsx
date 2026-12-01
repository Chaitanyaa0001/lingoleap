"use client";

import { useCallback, useEffect, useRef, useState, type CSSProperties, type ReactNode } from "react";
import { cn } from "@/lib/utils";

export type MascotMood = "happy" | "cheer" | "sad" | "sleep" | "talk" | "wave" | "point";

/**
 * How Leapy moves. All motion is CSS on SVG parts (see `.leapy` in
 * globals.css): transform-only, so it stays on the compositor. It's switched
 * off by `prefers-reduced-motion` and by the "Animations" setting.
 *
 * - idle:      gentle bob + breathing (and blinking, which every awake mood does)
 * - wave:      waves the raised arm
 * - celebrate: happy jumps with arms up
 * - point:     arm stretched out towards something, with a little jab
 * - hop:       one small hop (a reaction)
 * - none:      still (blinking only)
 */
export type MascotMotion = "idle" | "wave" | "celebrate" | "point" | "hop" | "none";

const INK = "#1f2d33";
const BODY = "#58cc02";
const SHADE = "#46a302";
const BELLY = "#d7ffb8";

/** Leapy the frog: LingoLeap's original mascot. */
export function Mascot({
  mood = "happy",
  motion = "idle",
  size = 120,
  className,
  muted,
  interactive,
  flip,
  style,
}: {
  mood?: MascotMood;
  motion?: MascotMotion;
  size?: number;
  className?: string;
  /** Greyed-out look for locked units. */
  muted?: boolean;
  /** Wiggles on hover. */
  interactive?: boolean;
  /** Mirror horizontally (e.g. to point left). */
  flip?: boolean;
  style?: CSSProperties;
}) {
  const eyesClosed = mood === "sleep";
  const lookUp = mood === "cheer";
  const lookSide = mood === "point" ? 3 : 0;
  // Deterministic per-size offset so a page of frogs doesn't blink in unison.
  const blinkDelay = `${((size * 37) % 41) / 10}s`;

  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 120 120"
      className={cn(
        "leapy overflow-visible",
        `leapy-${eyesClosed && motion === "idle" ? "sleep" : motion}`,
        interactive && "leapy-interactive",
        flip && "-scale-x-100",
        muted && "opacity-40 grayscale",
        className,
      )}
      style={{ "--leapy-blink-delay": blinkDelay, ...style } as CSSProperties}
      aria-hidden
    >
      <ellipse className="leapy-shadow" cx="60" cy="113" rx="36" ry="5.5" fill="rgba(0,0,0,.16)" />

      <g className="leapy-body">
        {/* Arms */}
        {mood === "cheer" ? (
          <>
            <path className="leapy-arm-l" d="M26 70 12 44" stroke={SHADE} strokeWidth="11" strokeLinecap="round" />
            <path className="leapy-arm-r" d="M94 70 108 44" stroke={SHADE} strokeWidth="11" strokeLinecap="round" />
          </>
        ) : mood === "wave" ? (
          <>
            <path className="leapy-arm-l" d="M26 78 18 96" stroke={SHADE} strokeWidth="11" strokeLinecap="round" />
            <path className="leapy-arm-r leapy-arm-raised" d="M94 72 110 50" stroke={SHADE} strokeWidth="11" strokeLinecap="round" />
          </>
        ) : mood === "point" ? (
          <>
            <path className="leapy-arm-l" d="M26 78 18 96" stroke={SHADE} strokeWidth="11" strokeLinecap="round" />
            <path className="leapy-arm-r leapy-arm-point" d="M94 72 117 64" stroke={SHADE} strokeWidth="11" strokeLinecap="round" />
          </>
        ) : (
          <>
            <path className="leapy-arm-l" d="M26 78 18 96" stroke={SHADE} strokeWidth="11" strokeLinecap="round" />
            <path className="leapy-arm-r" d="M94 78 102 96" stroke={SHADE} strokeWidth="11" strokeLinecap="round" />
          </>
        )}

        {/* Feet */}
        <ellipse cx="40" cy="106" rx="15" ry="7" fill={SHADE} />
        <ellipse cx="80" cy="106" rx="15" ry="7" fill={SHADE} />

        {/* Body */}
        <ellipse cx="60" cy="74" rx="40" ry="35" fill={BODY} />
        <ellipse cx="60" cy="86" rx="25" ry="19" fill={BELLY} />

        {/* Eye bumps */}
        <circle cx="38" cy="40" r="19" fill={BODY} />
        <circle cx="82" cy="40" r="19" fill={BODY} />

        {eyesClosed ? (
          <>
            <path d="M29 42q9 7 18 0" stroke={INK} strokeWidth="4" strokeLinecap="round" fill="none" />
            <path d="M73 42q9 7 18 0" stroke={INK} strokeWidth="4" strokeLinecap="round" fill="none" />
            <g className="leapy-zzz" fill="var(--muted)" fontWeight="900">
              <text x="98" y="20" fontSize="16">
                z
              </text>
              <text x="108" y="8" fontSize="12">
                z
              </text>
            </g>
          </>
        ) : (
          <>
            <g className="leapy-eyes">
              <circle cx="38" cy="40" r="13" fill="#fff" />
              <circle cx="82" cy="40" r="13" fill="#fff" />
              <circle cx={(mood === "sad" ? 37 : 40) + lookSide} cy={lookUp ? 36 : mood === "sad" ? 44 : 41} r="7" fill={INK} />
              <circle cx={(mood === "sad" ? 81 : 84) + lookSide} cy={lookUp ? 36 : mood === "sad" ? 44 : 41} r="7" fill={INK} />
              <circle cx={42 + lookSide} cy={lookUp ? 33 : 38} r="2.4" fill="#fff" />
              <circle cx={86 + lookSide} cy={lookUp ? 33 : 38} r="2.4" fill="#fff" />
            </g>
            {mood === "sad" && (
              <>
                <path d="M26 26l18 6" stroke={SHADE} strokeWidth="5" strokeLinecap="round" />
                <path d="M94 26l-18 6" stroke={SHADE} strokeWidth="5" strokeLinecap="round" />
              </>
            )}
          </>
        )}

        {/* Cheeks */}
        <ellipse cx="30" cy="66" rx="7" ry="4.5" fill="#ff86d0" opacity=".55" />
        <ellipse cx="90" cy="66" rx="7" ry="4.5" fill="#ff86d0" opacity=".55" />

        {/* Mouth */}
        {mood === "sad" ? (
          <path d="M46 72q14-10 28 0" stroke={INK} strokeWidth="4.5" strokeLinecap="round" fill="none" />
        ) : mood === "cheer" || mood === "talk" || mood === "wave" ? (
          <>
            <path d="M42 62q18 2 36 0q-2 18-18 18t-18-18Z" fill={INK} />
            <path d="M50 74q10-6 20 0q-4 6-10 6t-10-6Z" fill="#ff86d0" />
          </>
        ) : mood === "sleep" ? (
          <ellipse cx="60" cy="66" rx="5" ry="4" fill={INK} />
        ) : (
          <path d="M44 62q16 14 32 0" stroke={INK} strokeWidth="4.5" strokeLinecap="round" fill="none" />
        )}
      </g>
    </svg>
  );
}

/** Speech bubble for Leapy. `side` is where the tail points (towards the frog). */
export function MascotBubble({
  children,
  tail = "bottom",
  className,
}: {
  children: ReactNode;
  tail?: "bottom" | "left" | "right";
  className?: string;
}) {
  return (
    <div
      role="status"
      className={cn(
        "relative w-max max-w-[220px] animate-pop-in rounded-2xl border-2 border-line bg-bg px-4 py-2.5 text-[15px] font-extrabold leading-snug text-ink-strong shadow-[var(--shadow-pop)]",
        className,
      )}
    >
      {children}
      <span
        aria-hidden
        className={cn(
          "absolute h-3.5 w-3.5 rotate-45 border-line bg-bg",
          tail === "bottom" && "-bottom-[9px] left-1/2 -translate-x-1/2 border-b-2 border-r-2",
          tail === "left" && "-left-[9px] top-1/2 -translate-y-1/2 border-b-2 border-l-2",
          tail === "right" && "-right-[9px] top-1/2 -translate-y-1/2 border-r-2 border-t-2",
        )}
      />
    </div>
  );
}

export interface MascotReaction {
  mood: MascotMood;
  motion: MascotMotion;
  message?: ReactNode;
  /** Bumped on every reaction so one-shot animations replay. */
  seq?: number;
}

/** A reaction that plays for `ms`, then falls back to the resting pose. */
export function useMascotReaction(rest: MascotReaction) {
  const [reaction, setReaction] = useState<MascotReaction | null>(null);
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);
  const seq = useRef(0);
  const react = useCallback((r: MascotReaction | null, ms = 3500) => {
    clearTimeout(timer.current);
    setReaction(r && { ...r, seq: ++seq.current });
    if (r && ms > 0) timer.current = setTimeout(() => setReaction(null), ms);
  }, []);
  useEffect(() => () => clearTimeout(timer.current), []);
  return [reaction ?? rest, react] as const;
}

const TAPS: { de: string; en: string }[] = [
  { de: "Hallo!", en: "Hello!" },
  { de: "Weiter so!", en: "Keep it up!" },
  { de: "Du schaffst das!", en: "You can do it!" },
  { de: "Sehr gut!", en: "Very good!" },
  { de: "Los geht's!", en: "Let's go!" },
];

/**
 * Leapy as a companion: shows the current reaction's speech bubble, wiggles
 * on hover and says something encouraging (in German, with the English)
 * when tapped.
 */
export function MascotCompanion({
  reaction,
  onReact,
  size = 140,
  muted,
  flip,
  bubbleClassName,
  mascotClassName,
  className,
}: {
  reaction: MascotReaction;
  onReact?: (r: MascotReaction | null, ms?: number) => void;
  size?: number;
  muted?: boolean;
  flip?: boolean;
  bubbleClassName?: string;
  mascotClassName?: string;
  className?: string;
}) {
  const taps = useRef(0);
  const tap = () => {
    const t = TAPS[taps.current++ % TAPS.length];
    onReact?.(
      {
        mood: "talk",
        motion: "hop",
        message: (
          <>
            {t.de} <span className="font-bold text-muted-strong dark:text-muted">({t.en})</span>
          </>
        ),
      },
      2600,
    );
  };
  return (
    <div className={cn("relative", className)}>
      {reaction.message && (
        <div className={cn("absolute bottom-full left-1/2 z-10 mb-1 w-max max-w-[220px] -translate-x-1/2", bubbleClassName)}>
          <MascotBubble className="max-w-full">{reaction.message}</MascotBubble>
        </div>
      )}
      <button
        type="button"
        onClick={onReact ? tap : undefined}
        tabIndex={onReact ? 0 : -1}
        aria-label={onReact ? "Leapy the frog: tap for encouragement" : undefined}
        aria-hidden={onReact ? undefined : true}
        className={cn("block rounded-3xl focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-duo-blue", !onReact && "cursor-default")}
      >
        <Mascot
          // Re-mount on a new reaction so its one-shot animation replays.
          key={reaction.seq ?? 0}
          mood={reaction.mood}
          motion={reaction.motion}
          size={size}
          muted={muted}
          flip={flip}
          interactive={!!onReact}
          className={mascotClassName}
        />
      </button>
    </div>
  );
}
