"use client";

import { useEffect, useRef, type ComponentType, type CSSProperties } from "react";
import type { NodeStatus } from "@/lib/store";
import type { PathNodeDef } from "@/lib/types";
import { cn } from "@/lib/utils";
import { BookGlyph, ChestArt, CheckGlyph, HeadphonesGlyph, StarGlyph, TrophyGlyph } from "../icons";

/*
 * Every node, whatever its kind or state, sits in the same SLOT × SLOT box,
 * and every circle has the same FACE diameter and the same 3D edge, so the
 * path stays evenly aligned. LearningPath positions the slots.
 */
export const SLOT = 104;
const FACE = 72;
const EDGE = 7; // 3D bottom edge
const RING_R = 46;
const RING_W = 8;
/** The face sits slightly above the slot centre so face + edge are centred in the ring. */
const FACE_TOP = (SLOT - FACE - EDGE) / 2;

const GLYPHS: Record<PathNodeDef["kind"], ComponentType<{ size?: number }>> = {
  lesson: StarGlyph,
  story: BookGlyph,
  listen: HeadphonesGlyph,
  trophy: TrophyGlyph,
  chest: StarGlyph,
};

/** Face colours per state. Completed + active are green; a finished trophy is gold. */
function palette(kind: PathNodeDef["kind"], status: NodeStatus) {
  if (status === "locked") return { face: "var(--locked)", edge: "var(--locked-dark)", ink: "var(--locked-icon)" };
  if (kind === "trophy" && status === "completed") return { face: "var(--yellow)", edge: "var(--yellow-dark)", ink: "#fff" };
  return { face: "var(--green)", edge: "var(--green-dark)", ink: "#fff" };
}

interface PathNodeProps {
  node: PathNodeDef;
  status: NodeStatus;
  /** Completed levels in this node. */
  done: number;
  isCurrent: boolean;
  open: boolean;
  onToggle: () => void;
  onClose: () => void;
  popover: React.ReactNode;
  /** Receives the slot element (used to scroll to the current lesson). */
  nodeRef?: (el: HTMLDivElement | null) => void;
  style?: CSSProperties;
}

export function PathNode({ node, status, done, isCurrent, open, onToggle, onClose, popover, nodeRef, style }: PathNodeProps) {
  const wrap = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    const onDown = (e: PointerEvent) => wrap.current && !wrap.current.contains(e.target as Node) && onClose();
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    document.addEventListener("pointerdown", onDown);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("pointerdown", onDown);
      document.removeEventListener("keydown", onKey);
    };
  }, [open, onClose]);

  const isChest = node.kind === "chest";
  const locked = status === "locked";
  const completed = status === "completed";
  const Glyph = completed && node.kind !== "trophy" ? CheckGlyph : GLYPHS[node.kind];
  const colors = palette(node.kind, status);
  const label = `${node.title}${locked ? " (locked)" : completed ? " (completed)" : isCurrent ? " (current)" : ""}`;

  return (
    <div
      ref={(el) => {
        wrap.current = el;
        nodeRef?.(el);
      }}
      data-node={node.id}
      data-status={status}
      className={cn("absolute", open ? "z-30" : isCurrent ? "z-20" : "z-10")}
      style={{ width: SLOT, height: SLOT, ...style }}
    >
      {isCurrent && !open && (
        <div className="pointer-events-none absolute -top-[46px] left-1/2 z-10 animate-bounce-soft">
          <div className="relative whitespace-nowrap rounded-xl border-2 border-line bg-bg px-3 py-1.5 text-[15px] font-extrabold uppercase tracking-[0.8px] text-duo-green shadow-[var(--shadow-pop)]">
            {done > 0 ? "Continue" : "Start"}
            <span className="absolute -bottom-[9px] left-1/2 h-4 w-4 -translate-x-1/2 rotate-45 border-b-2 border-r-2 border-line bg-bg" />
          </div>
        </div>
      )}

      {isCurrent && !isChest && <ProgressRing fraction={done / node.levels} />}

      {isChest ? (
        <button
          type="button"
          onClick={onToggle}
          aria-label={label}
          aria-expanded={open}
          className={cn(
            "absolute inset-0 flex items-center justify-center rounded-full transition-transform duration-150 hover:scale-105 active:scale-95",
            "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-duo-blue",
          )}
        >
          {status === "active" && (
            <span aria-hidden className="absolute inset-3 animate-node-pulse rounded-full" style={{ "--pulse": "var(--yellow)" } as CSSProperties} />
          )}
          <ChestArt size={86} state={locked ? "locked" : completed ? "open" : "ready"} />
        </button>
      ) : (
        <button
          type="button"
          onClick={onToggle}
          aria-label={label}
          aria-expanded={open}
          className={cn(
            "group absolute flex items-center justify-center rounded-full transition-[transform,box-shadow,filter] duration-100",
            "shadow-[0_var(--edge)_0_var(--node-edge)] active:translate-y-[var(--edge)] active:shadow-none",
            "focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-duo-blue",
            !locked && "hover:brightness-105",
          )}
          style={
            {
              width: FACE,
              height: FACE,
              left: (SLOT - FACE) / 2,
              top: FACE_TOP,
              background: colors.face,
              color: colors.ink,
              "--node-edge": colors.edge,
              "--edge": `${EDGE}px`,
            } as CSSProperties
          }
        >
          {isCurrent && <span aria-hidden className="absolute -inset-1 animate-node-pulse rounded-full" />}
          <span className={cn("relative drop-shadow-[0_2px_0_rgba(0,0,0,0.12)]", locked && "opacity-90")}>
            <Glyph size={36} />
          </span>
          {!locked && <span aria-hidden className="pointer-events-none absolute left-[17%] top-[13%] h-[16%] w-[26%] -rotate-12 rounded-full bg-white/30" />}
        </button>
      )}

      {!isChest && done > 0 && <CrownBadge levels={Math.min(done, node.levels)} max={node.levels} />}

      {open && (
        <div className="absolute left-1/2 top-full z-40 mt-2 w-[300px] max-w-[calc(100vw-32px)] -translate-x-1/2 animate-pop-in">
          {popover}
        </div>
      )}
    </div>
  );
}

/** Crown with the number of finished levels, on the face's lower right. */
function CrownBadge({ levels, max }: { levels: number; max: number }) {
  return (
    <span
      data-crowns={levels}
      title={`${levels} of ${max} levels complete`}
      aria-label={`${levels} of ${max} levels complete`}
      className="pointer-events-none absolute z-[2] flex h-7 min-w-7 items-center justify-center"
      style={{ left: (SLOT + FACE) / 2 - 20, top: FACE_TOP + FACE - 22 }}
    >
      <svg width="28" height="24" viewBox="0 0 28 24" aria-hidden className="absolute inset-0 m-auto drop-shadow-[0_2px_0_var(--yellow-dark)]">
        <path d="M3 8l5.5 4.5L14 4l5.5 8.5L25 8l-2.5 13h-17Z" fill="var(--yellow)" stroke="var(--bg)" strokeWidth="2" strokeLinejoin="round" />
      </svg>
      <span className="relative mt-1.5 text-[11px] font-black text-[#7a5200]">{levels}</span>
    </span>
  );
}

/** Level progress around the current node, centred on the face + edge. */
function ProgressRing({ fraction }: { fraction: number }) {
  const c = 2 * Math.PI * RING_R;
  const mid = SLOT / 2;
  return (
    <svg className="pointer-events-none absolute inset-0" width={SLOT} height={SLOT} viewBox={`0 0 ${SLOT} ${SLOT}`} aria-hidden>
      <circle cx={mid} cy={mid} r={RING_R} stroke="var(--locked)" strokeWidth={RING_W} fill="none" />
      {fraction > 0 && (
        <circle
          cx={mid}
          cy={mid}
          r={RING_R}
          stroke="var(--green)"
          strokeWidth={RING_W}
          fill="none"
          strokeLinecap="round"
          strokeDasharray={c}
          strokeDashoffset={c * (1 - Math.min(1, fraction))}
          transform={`rotate(-90 ${mid} ${mid})`}
          className="transition-[stroke-dashoffset] duration-700"
        />
      )}
    </svg>
  );
}
