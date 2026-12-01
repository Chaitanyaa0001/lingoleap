import type { SVGProps } from "react";
import type { FlagCode } from "@/lib/types";

type IconProps = SVGProps<SVGSVGElement> & { size?: number };

function svg(size: number | undefined, viewBox: string, props: SVGProps<SVGSVGElement>) {
  return { width: size ?? 32, height: size ?? 32, viewBox, fill: "none", "aria-hidden": true, ...props };
}

/* ------------------------------------------------------------------ */
/* Sidebar navigation                                                  */
/* ------------------------------------------------------------------ */

export function HomeIcon({ size, ...p }: IconProps) {
  return (
    <svg {...svg(size, "0 0 32 32", p)}>
      <rect x="6.5" y="13" width="19" height="15" rx="2.5" fill="#ffc800" />
      <rect x="18" y="13" width="7.5" height="15" rx="2" fill="#f5a700" />
      <rect x="13" y="19" width="6" height="9" rx="1.5" fill="#ff9600" />
      <path d="M2.6 14.6 15 3.6a1.6 1.6 0 0 1 2 0l12.4 11a1.2 1.2 0 0 1-.8 2.1H3.4a1.2 1.2 0 0 1-.8-2.1Z" fill="#ff4b4b" />
      <path d="M16 3.3v13.4h12.6a1.2 1.2 0 0 0 .8-2.1L17 3.6a1.6 1.6 0 0 0-1-.3Z" fill="#ea2b2b" />
      <circle cx="16" cy="11.5" r="2.2" fill="#fff" />
    </svg>
  );
}

export function SoundsIcon({ size, ...p }: IconProps) {
  return (
    <svg {...svg(size, "0 0 32 32", p)}>
      <path d="M2.5 16C6 8.5 11.5 7.6 16 9.8c4.5-2.2 10-1.3 13.5 6.2-3.5 7.5-8.7 9.5-13.5 9.5S6 23.5 2.5 16Z" fill="#ff4b4b" />
      <path d="M7 16c3-2.4 6-3.2 9-2.2 3-1 6-.2 9 2.2-3 3.4-6 4.4-9 4.4S10 19.4 7 16Z" fill="#7a1b1b" />
      <path d="M9 15.1c2.2-1.1 4.7-1.4 7-.9 2.3-.5 4.8-.2 7 .9v1.6H9v-1.6Z" fill="#fff" />
      <path d="M11 19c1.6.8 3.3 1.2 5 1.2s3.4-.4 5-1.2c-1.4-.9-3.2-1.3-5-1.3s-3.6.4-5 1.3Z" fill="#ff86d0" />
    </svg>
  );
}

export function PracticeIcon({ size, ...p }: IconProps) {
  return (
    <svg {...svg(size, "0 0 32 32", p)}>
      <g transform="rotate(-35 16 16)">
        <rect x="8" y="14.3" width="16" height="3.4" rx="1.2" fill="#afafaf" />
        <rect x="5.5" y="8" width="5" height="16" rx="2.2" fill="#1cb0f6" />
        <rect x="21.5" y="8" width="5" height="16" rx="2.2" fill="#1cb0f6" />
        <rect x="2.2" y="11" width="3.6" height="10" rx="1.6" fill="#1899d6" />
        <rect x="26.2" y="11" width="3.6" height="10" rx="1.6" fill="#1899d6" />
        <rect x="6.5" y="9.5" width="1.6" height="7" rx=".8" fill="#84d8ff" />
      </g>
    </svg>
  );
}

export function LeaderboardIcon({ size, ...p }: IconProps) {
  return (
    <svg {...svg(size, "0 0 32 32", p)}>
      <path d="M16 2.5 27.5 6.6v8.6c0 7-5 12-11.5 14.3C9.5 27.2 4.5 22.2 4.5 15.2V6.6L16 2.5Z" fill="#ffc800" />
      <path d="M16 2.5v27C9.5 27.2 4.5 22.2 4.5 15.2V6.6L16 2.5Z" fill="#ffde3d" />
      <path d="M16 9.5 11 11.3v4.3c0 3.4 2.3 5.8 5 7 2.7-1.2 5-3.6 5-7v-4.3l-5-1.8Z" fill="#f5a700" opacity=".55" />
    </svg>
  );
}

export function QuestsIcon({ size, ...p }: IconProps) {
  return (
    <svg {...svg(size, "0 0 32 32", p)}>
      <rect x="3.5" y="13" width="25" height="15" rx="2.5" fill="#e07b23" />
      <path d="M3.5 13v-2.5A6.5 6.5 0 0 1 10 4h12a6.5 6.5 0 0 1 6.5 6.5V13h-25Z" fill="#ffc800" />
      <rect x="3.5" y="13" width="25" height="3.5" fill="#f5a700" />
      <rect x="7.5" y="4.4" width="3.5" height="23.6" fill="#ffc800" />
      <rect x="21" y="4.4" width="3.5" height="23.6" fill="#ffc800" />
      <rect x="13" y="11.5" width="6" height="7" rx="1.5" fill="#fff4cc" />
      <circle cx="16" cy="14.6" r="1.3" fill="#a05a14" />
    </svg>
  );
}

export function ShopIcon({ size, ...p }: IconProps) {
  return (
    <svg {...svg(size, "0 0 32 32", p)}>
      <rect x="5" y="13" width="22" height="15.5" rx="2" fill="#e5e5e5" />
      <rect x="9" y="17" width="6.5" height="11.5" rx="1.2" fill="#1cb0f6" />
      <rect x="18" y="17" width="5.5" height="5" rx="1" fill="#84d8ff" />
      <path d="M3 9.2 5.4 3.6h21.2L29 9.2v2a3.2 3.2 0 0 1-6.5 0 3.2 3.2 0 0 1-6.5 0 3.2 3.2 0 0 1-6.5 0 3.2 3.2 0 0 1-6.5 0v-2Z" fill="#ff4b4b" />
      <path d="M9.5 3.6h3.8L13 11.2a3.2 3.2 0 0 1-3.5 0V3.6ZM18.7 3.6h3.8v7.6a3.2 3.2 0 0 1-3.5 0l-.3-7.6Z" fill="#fff" />
    </svg>
  );
}

export function MoreIcon({ size, ...p }: IconProps) {
  return (
    <svg {...svg(size, "0 0 32 32", p)}>
      <circle cx="16" cy="16" r="14" fill="#ce82ff" />
      <circle cx="10" cy="16" r="2.2" fill="#fff" />
      <circle cx="16" cy="16" r="2.2" fill="#fff" />
      <circle cx="22" cy="16" r="2.2" fill="#fff" />
    </svg>
  );
}

/* ------------------------------------------------------------------ */
/* Stats                                                               */
/* ------------------------------------------------------------------ */

export function FlameIcon({ size, active = true, ...p }: IconProps & { active?: boolean }) {
  return (
    <svg {...svg(size, "0 0 24 30", p)}>
      <path
        d="M12 1.2c1 5 7.2 8 8.6 14.3C22 23 17.6 29 12 29S2 24.6 3 17.6c.7-4.8 4-6.6 4.5-10.6 2.5 2 3 4 3 6 2-3 2.6-6.8 1.5-11.8Z"
        fill={active ? "#ff9600" : "var(--locked)"}
      />
      <path
        d="M12 15c1 2.6 4 4 4 7.5 0 2.5-1.9 4.5-4 4.5s-4-2-4-4.5c0-2.5 2-3 2.5-5 .8.8 1.2 1.6 1.2 2.6.6-1.6.8-3.3.3-5.1Z"
        fill={active ? "#ffc800" : "var(--locked-icon)"}
      />
    </svg>
  );
}

export function GemIcon({ size, ...p }: IconProps) {
  return (
    <svg {...svg(size, "0 0 24 26", p)}>
      <path d="M12 1.5 21.5 7v12L12 24.5 2.5 19V7L12 1.5Z" fill="#1cb0f6" />
      <path d="M12 1.5 21.5 7 12 12.5 2.5 7 12 1.5Z" fill="#49c0f8" />
      <path d="M2.5 7 12 12.5v12L2.5 19V7Z" fill="#1899d6" />
      <path d="M7 6.5 10.5 4.6" stroke="#fff" strokeWidth="1.8" strokeLinecap="round" opacity=".85" />
    </svg>
  );
}

export function HeartIcon({ size, filled = true, ...p }: IconProps & { filled?: boolean }) {
  return (
    <svg {...svg(size, "0 0 24 22", p)}>
      <path
        d="M12 21s-8.3-5.3-10-10.4C.9 7 3.2 2.6 7.1 2.6c2 0 3.6 1 4.9 2.8 1.3-1.8 2.9-2.8 4.9-2.8 3.9 0 6.2 4.4 5.1 8C20.3 15.7 12 21 12 21Z"
        fill={filled ? "#ff4b4b" : "var(--locked)"}
      />
      <ellipse cx="7.2" cy="7.4" rx="2.2" ry="1.5" transform="rotate(-35 7.2 7.4)" fill="#fff" opacity={filled ? 0.55 : 0.25} />
    </svg>
  );
}

export function BoltIcon({ size, ...p }: IconProps) {
  return (
    <svg {...svg(size, "0 0 24 30", p)}>
      <path d="M14.5 1 3 17h7.5L8.5 29 21 12.5h-7.6L14.5 1Z" fill="#ffc800" />
      <path d="M14.5 1 3 17h4L14.5 1Z" fill="#ffde3d" />
    </svg>
  );
}

export function SnowflakeIcon({ size, ...p }: IconProps) {
  return (
    <svg {...svg(size, "0 0 32 32", p)}>
      <rect x="2" y="2" width="28" height="28" rx="8" fill="#84d8ff" />
      <g stroke="#fff" strokeWidth="2.6" strokeLinecap="round">
        <path d="M16 7v18M8.2 11.5l15.6 9M8.2 20.5l15.6-9" />
        <path d="m13 8.5 3 2.5 3-2.5M13 23.5l3-2.5 3 2.5" />
      </g>
    </svg>
  );
}

/* ------------------------------------------------------------------ */
/* Path node glyphs (white)                                            */
/* ------------------------------------------------------------------ */

export function StarGlyph({ size, ...p }: IconProps) {
  return (
    <svg {...svg(size, "0 0 32 32", p)}>
      <path
        d="M16 3.5c.7 0 1.3.4 1.6 1l3 6.2 6.8 1c1.4.2 2 2 1 3l-5 4.8 1.2 6.8c.2 1.4-1.3 2.5-2.6 1.8L16 24.9l-6 3.2c-1.3.7-2.8-.4-2.6-1.8l1.2-6.8-5-4.8c-1-1-.4-2.8 1-3l6.8-1 3-6.2c.3-.6.9-1 1.6-1Z"
        fill="currentColor"
      />
    </svg>
  );
}

export function CheckGlyph({ size, ...p }: IconProps) {
  return (
    <svg {...svg(size, "0 0 32 32", p)}>
      <path d="m7 16.5 6 6L25.5 10" stroke="currentColor" strokeWidth="5" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

export function BookGlyph({ size, ...p }: IconProps) {
  return (
    <svg {...svg(size, "0 0 32 32", p)}>
      <path d="M3 7.5C3 6.4 4 5.5 5 5.7c4 .5 7.6 1.9 10 4v17c-2.7-2-6-3.3-10-3.8-1.1-.1-2-1-2-2.1V7.5Z" fill="currentColor" />
      <path d="M29 7.5c0-1.1-1-2-2-1.8-4 .5-7.6 1.9-10 4v17c2.7-2 6-3.3 10-3.8 1.1-.1 2-1 2-2.1V7.5Z" fill="currentColor" opacity=".85" />
    </svg>
  );
}

export function HeadphonesGlyph({ size, ...p }: IconProps) {
  return (
    <svg {...svg(size, "0 0 32 32", p)}>
      <path d="M5 19v-3a11 11 0 0 1 22 0v3" stroke="currentColor" strokeWidth="3.5" strokeLinecap="round" />
      <rect x="3.5" y="17" width="7" height="11" rx="3" fill="currentColor" />
      <rect x="21.5" y="17" width="7" height="11" rx="3" fill="currentColor" />
    </svg>
  );
}

export function TrophyGlyph({ size, ...p }: IconProps) {
  return (
    <svg {...svg(size, "0 0 32 32", p)}>
      <path d="M9 4h14v8a7 7 0 0 1-14 0V4Z" fill="currentColor" />
      <path d="M9 7H5.5a1 1 0 0 0-1 1v1.5A5 5 0 0 0 9.5 14.5M23 7h3.5a1 1 0 0 1 1 1v1.5a5 5 0 0 1-5 5" stroke="currentColor" strokeWidth="2.6" />
      <path d="M14 18.5h4v4.5h-4z" fill="currentColor" />
      <rect x="9.5" y="23" width="13" height="5" rx="1.5" fill="currentColor" />
    </svg>
  );
}

export function LockGlyph({ size, ...p }: IconProps) {
  return (
    <svg {...svg(size, "0 0 32 32", p)}>
      <path d="M10 14v-3.5a6 6 0 0 1 12 0V14" stroke="currentColor" strokeWidth="3.5" />
      <rect x="6" y="13" width="20" height="15" rx="3.5" fill="currentColor" />
    </svg>
  );
}

export function DumbbellGlyph({ size, ...p }: IconProps) {
  return (
    <svg {...svg(size, "0 0 32 32", p)}>
      <rect x="8" y="14" width="16" height="4" rx="1.5" fill="currentColor" />
      <rect x="5" y="8" width="5" height="16" rx="2.2" fill="currentColor" />
      <rect x="22" y="8" width="5" height="16" rx="2.2" fill="currentColor" />
      <rect x="1.5" y="11" width="3.5" height="10" rx="1.5" fill="currentColor" />
      <rect x="27" y="11" width="3.5" height="10" rx="1.5" fill="currentColor" />
    </svg>
  );
}

/** Treasure chest illustration used on the path. */
export function ChestArt({ size, state = "ready", ...p }: IconProps & { state?: "locked" | "ready" | "open" }) {
  const locked = state === "locked";
  const c = locked
    ? { lid: "var(--locked)", body: "var(--locked-dark)", band: "var(--locked)", inside: "var(--locked-dark)", lock: "var(--locked-icon)" }
    : { lid: "#ffc800", body: "#c8742b", band: "#ffc800", inside: "#7a3e10", lock: "#a05a14" };
  if (state === "open") {
    return (
      <svg {...svg(size, "0 0 80 80", p)}>
        <ellipse cx="40" cy="74" rx="30" ry="4" fill="rgba(0,0,0,.18)" />
        <path d="M10 24h60l-6-14H16l-6 14Z" fill={c.lid} />
        <rect x="10" y="34" width="60" height="38" rx="4" fill={c.body} />
        <rect x="14" y="30" width="52" height="10" rx="2" fill={c.inside} />
        <rect x="10" y="40" width="60" height="6" fill={c.band} />
        <rect x="18" y="34" width="7" height="38" fill={c.band} />
        <rect x="55" y="34" width="7" height="38" fill={c.band} />
      </svg>
    );
  }
  return (
    <svg {...svg(size, "0 0 80 80", p)}>
      <ellipse cx="40" cy="74" rx="30" ry="4" fill="rgba(0,0,0,.18)" />
      <rect x="10" y="32" width="60" height="40" rx="4" fill={c.body} />
      <path d="M10 34V24c0-7 5-12 12-12h36c7 0 12 5 12 12v10H10Z" fill={c.lid} />
      <rect x="10" y="32" width="60" height="7" fill={c.band} opacity={locked ? 1 : 0.85} />
      <rect x="18" y="12.5" width="7" height="59.5" fill={c.band} />
      <rect x="55" y="12.5" width="7" height="59.5" fill={c.band} />
      <rect x="33" y="27" width="14" height="16" rx="3" fill={locked ? "var(--locked)" : "#fff4cc"} />
      <circle cx="40" cy="34" r="2.6" fill={c.lock} />
      <rect x="39" y="35" width="2" height="4" rx="1" fill={c.lock} />
    </svg>
  );
}

/* ------------------------------------------------------------------ */
/* UI glyphs                                                           */
/* ------------------------------------------------------------------ */

export function CloseIcon({ size, ...p }: IconProps) {
  return (
    <svg {...svg(size, "0 0 24 24", p)}>
      <path d="M5 5l14 14M19 5 5 19" stroke="currentColor" strokeWidth="3" strokeLinecap="round" />
    </svg>
  );
}

export function ArrowLeftIcon({ size, ...p }: IconProps) {
  return (
    <svg {...svg(size, "0 0 24 24", p)}>
      <path d="M20 12H5M11 5l-7 7 7 7" stroke="currentColor" strokeWidth="2.8" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

export function ArrowDownIcon({ size, ...p }: IconProps) {
  return (
    <svg {...svg(size, "0 0 24 24", p)}>
      <path d="M12 4v15M5 12l7 7 7-7" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

export function ChevronRightIcon({ size, ...p }: IconProps) {
  return (
    <svg {...svg(size, "0 0 24 24", p)}>
      <path d="m9 5 7 7-7 7" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

export function PencilIcon({ size, ...p }: IconProps) {
  return (
    <svg {...svg(size, "0 0 24 24", p)}>
      <path d="M4 20h4L19 9a2.8 2.8 0 0 0-4-4L4 16v4Z" fill="currentColor" />
    </svg>
  );
}

export function PlusIcon({ size, ...p }: IconProps) {
  return (
    <svg {...svg(size, "0 0 24 24", p)}>
      <path d="M12 5v14M5 12h14" stroke="currentColor" strokeWidth="3" strokeLinecap="round" />
    </svg>
  );
}

export function GuidebookIcon({ size, ...p }: IconProps) {
  return (
    <svg {...svg(size, "0 0 24 24", p)}>
      <rect x="4" y="2.5" width="16" height="19" rx="3" fill="currentColor" />
      <path d="M8 8h8M8 12h8M8 16h5" stroke="var(--unit, #58cc02)" strokeWidth="2" strokeLinecap="round" />
      <path d="M2 7h3M2 12h3M2 17h3" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
    </svg>
  );
}

export function SpeakerIcon({ size, ...p }: IconProps) {
  return (
    <svg {...svg(size, "0 0 24 24", p)}>
      <path d="M3.5 9.5h3.2L12 5v14l-5.3-4.5H3.5a1 1 0 0 1-1-1v-3a1 1 0 0 1 1-1Z" fill="currentColor" />
      <path d="M15.5 9a4.5 4.5 0 0 1 0 6M18 6.5a8 8 0 0 1 0 11" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" />
    </svg>
  );
}

export function TurtleIcon({ size, ...p }: IconProps) {
  return (
    <svg {...svg(size, "0 0 24 24", p)}>
      <path d="M3 15c0-4.5 3.5-8 8-8s8 3.5 8 8H3Z" fill="currentColor" />
      <circle cx="20.5" cy="13" r="2.2" fill="currentColor" />
      <rect x="5" y="15" width="3" height="4" rx="1.2" fill="currentColor" />
      <rect x="14" y="15" width="3" height="4" rx="1.2" fill="currentColor" />
    </svg>
  );
}

export function CheckCircleIcon({ size, ...p }: IconProps) {
  return (
    <svg {...svg(size, "0 0 32 32", p)}>
      <circle cx="16" cy="16" r="16" fill="currentColor" />
      <path d="m9.5 16.5 4.5 4.5 8.5-9" stroke="var(--bg)" strokeWidth="3.5" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

export function XCircleIcon({ size, ...p }: IconProps) {
  return (
    <svg {...svg(size, "0 0 32 32", p)}>
      <circle cx="16" cy="16" r="16" fill="currentColor" />
      <path d="m11 11 10 10M21 11 11 21" stroke="var(--bg)" strokeWidth="3.5" strokeLinecap="round" />
    </svg>
  );
}

export function GearIcon({ size, ...p }: IconProps) {
  return (
    <svg {...svg(size, "0 0 24 24", p)}>
      <path
        d="M10.3 2h3.4l.5 2.6 1.8.8 2.2-1.5 2.4 2.4-1.5 2.2.8 1.8 2.6.5v3.4l-2.6.5-.8 1.8 1.5 2.2-2.4 2.4-2.2-1.5-1.8.8-.5 2.6h-3.4l-.5-2.6-1.8-.8-2.2 1.5-2.4-2.4 1.5-2.2-.8-1.8L2 13.7v-3.4l2.6-.5.8-1.8-1.5-2.2 2.4-2.4 2.2 1.5 1.8-.8.5-2.6Z"
        fill="currentColor"
      />
      <circle cx="12" cy="12" r="3.3" fill="var(--bg)" />
    </svg>
  );
}

export function MoonIcon({ size, ...p }: IconProps) {
  return (
    <svg {...svg(size, "0 0 24 24", p)}>
      <path d="M20 14.5A8.5 8.5 0 0 1 9.5 4a8.5 8.5 0 1 0 10.5 10.5Z" fill="currentColor" />
    </svg>
  );
}

export function SunIcon({ size, ...p }: IconProps) {
  return (
    <svg {...svg(size, "0 0 24 24", p)}>
      <circle cx="12" cy="12" r="4.5" fill="currentColor" />
      <path
        d="M12 2v2.5M12 19.5V22M2 12h2.5M19.5 12H22M4.9 4.9l1.8 1.8M17.3 17.3l1.8 1.8M4.9 19.1l1.8-1.8M17.3 6.7l1.8-1.8"
        stroke="currentColor"
        strokeWidth="2.2"
        strokeLinecap="round"
      />
    </svg>
  );
}

export function SearchIcon({ size, ...p }: IconProps) {
  return (
    <svg {...svg(size, "0 0 32 32", p)}>
      <circle cx="13" cy="13" r="9" fill="#ddf4ff" stroke="#1cb0f6" strokeWidth="3" />
      <path d="m20 20 8 8" stroke="#ff9600" strokeWidth="4" strokeLinecap="round" />
      <path d="M9 10.5a4.5 4.5 0 0 1 4-3" stroke="#fff" strokeWidth="2" strokeLinecap="round" />
    </svg>
  );
}

export function EnvelopeIcon({ size, ...p }: IconProps) {
  return (
    <svg {...svg(size, "0 0 32 32", p)}>
      <rect x="3" y="7" width="26" height="19" rx="3" fill="#ffc800" />
      <path d="m3.5 9 12.5 9 12.5-9" stroke="#e5a500" strokeWidth="2.5" strokeLinejoin="round" />
      <circle cx="16" cy="9" r="5" fill="#58cc02" />
      <circle cx="14.5" cy="8.5" r="1" fill="#fff" />
      <circle cx="17.5" cy="8.5" r="1" fill="#fff" />
    </svg>
  );
}

export function TargetIcon({ size, ...p }: IconProps) {
  return (
    <svg {...svg(size, "0 0 32 32", p)}>
      <circle cx="16" cy="16" r="13" fill="#ff4b4b" />
      <circle cx="16" cy="16" r="9" fill="#fff" />
      <circle cx="16" cy="16" r="5" fill="#ff4b4b" />
      <path d="m16 16 11-11" stroke="#1cb0f6" strokeWidth="3" strokeLinecap="round" />
    </svg>
  );
}

export function BookIcon({ size, ...p }: IconProps) {
  return (
    <svg {...svg(size, "0 0 32 32", p)}>
      <path d="M3 7.5c0-1.1 1-2 2-1.8 4 .5 7.6 1.9 10 4v17c-2.7-2-6-3.3-10-3.8-1.1-.1-2-1-2-2.1V7.5Z" fill="#1cb0f6" />
      <path d="M29 7.5c0-1.1-1-2-2-1.8-4 .5-7.6 1.9-10 4v17c2.7-2 6-3.3 10-3.8 1.1-.1 2-1 2-2.1V7.5Z" fill="#1899d6" />
    </svg>
  );
}

export function ClockIcon({ size, ...p }: IconProps) {
  return (
    <svg {...svg(size, "0 0 32 32", p)}>
      <circle cx="16" cy="16" r="13" fill="#1cb0f6" />
      <circle cx="16" cy="16" r="10" fill="#fff" />
      <path d="M16 10v6.5l4 2.5" stroke="#1cb0f6" strokeWidth="2.8" strokeLinecap="round" />
    </svg>
  );
}

/* ------------------------------------------------------------------ */
/* Flags                                                               */
/* ------------------------------------------------------------------ */

export function Flag({ code, width = 32, className }: { code: FlagCode; width?: number; className?: string }) {
  const id = `flag-clip-${code}`;
  const h = Math.round(width * 0.75);
  return (
    <svg width={width} height={h} viewBox="0 0 32 24" className={className} aria-hidden>
      <defs>
        <clipPath id={id}>
          <rect x="1" y="1" width="30" height="22" rx="4.5" />
        </clipPath>
      </defs>
      <g clipPath={`url(#${id})`}>
        {code === "us" && (
          <>
            <rect width="32" height="24" fill="#fff" />
            {[0, 2, 4, 6, 8, 10].map((i) => (
              <rect key={i} y={1 + i * 2} width="32" height="2" fill="#ff4b4b" />
            ))}
            <rect width="15" height="12" fill="#1a5fb4" />
            {[3, 7, 11].map((x) => [3.5, 7.5].map((y) => <circle key={`${x}-${y}`} cx={x + 0.5} cy={y} r=".9" fill="#fff" />))}
          </>
        )}
        {code === "es" && (
          <>
            <rect width="32" height="24" fill="#ea2b2b" />
            <rect y="6" width="32" height="12" fill="#ffc800" />
          </>
        )}
        {code === "fr" && (
          <>
            <rect width="11" height="24" fill="#1a5fb4" />
            <rect x="11" width="10" height="24" fill="#fff" />
            <rect x="21" width="11" height="24" fill="#ea2b2b" />
          </>
        )}
        {code === "it" && (
          <>
            <rect width="11" height="24" fill="#1e9e4a" />
            <rect x="11" width="10" height="24" fill="#fff" />
            <rect x="21" width="11" height="24" fill="#ea2b2b" />
          </>
        )}
        {code === "jp" && (
          <>
            <rect width="32" height="24" fill="#fff" />
            <circle cx="16" cy="12" r="6" fill="#e0242f" />
          </>
        )}
        {code === "br" && (
          <>
            <rect width="32" height="24" fill="#1e9e4a" />
            <path d="M16 3.5 28.5 12 16 20.5 3.5 12Z" fill="#ffc800" />
            <circle cx="16" cy="12" r="5" fill="#1a3f8f" />
          </>
        )}
        {code === "de" && (
          <>
            <rect width="32" height="8" fill="#2b2b2b" />
            <rect y="8" width="32" height="8" fill="#ea2b2b" />
            <rect y="16" width="32" height="8" fill="#ffc800" />
          </>
        )}
        <rect x="1" y="17" width="30" height="6" fill="rgba(0,0,0,.08)" />
      </g>
      <rect x="1" y="1" width="30" height="22" rx="4.5" stroke="var(--border)" strokeWidth="2" fill="none" />
    </svg>
  );
}

/* ------------------------------------------------------------------ */
/* League badge                                                        */
/* ------------------------------------------------------------------ */

export function LeagueBadge({
  color,
  dark,
  locked,
  size = 64,
  className,
}: {
  color: string;
  dark: string;
  locked?: boolean;
  size?: number;
  className?: string;
}) {
  return (
    <svg width={size} height={size} viewBox="0 0 64 64" className={className} aria-hidden>
      <path
        d="M32 4 56 11v20c0 14-10 24-24 29C18 55 8 45 8 31V11L32 4Z"
        fill={locked ? "var(--locked)" : color}
        stroke={locked ? "var(--locked-dark)" : dark}
        strokeWidth="3"
      />
      {locked ? (
        <g fill="var(--locked-icon)">
          <circle cx="32" cy="28" r="6" />
          <path d="M28 32h8l2 12H26l2-12Z" />
        </g>
      ) : (
        <>
          <path d="M32 4v56C18 55 8 45 8 31V11L32 4Z" fill="#fff" opacity=".18" />
          <path d="M22 40c4-10 12-18 20-20-2 7-7 15-16 20h-4Z" fill="#fff" opacity=".75" />
          <path d="M21 43 30 33" stroke={dark} strokeWidth="2.5" strokeLinecap="round" />
        </>
      )}
    </svg>
  );
}
