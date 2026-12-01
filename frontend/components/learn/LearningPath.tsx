"use client";

import { useRouter } from "next/navigation";
import { useEffect, useRef, useState, type CSSProperties } from "react";
import { UNIT_COLORS, xpLabel } from "@/lib/display";
import { playSound, speak } from "@/lib/media";
import { claimChest, courseProgress, errorMessage, useAppState, useCourse, type NodeStatus } from "@/lib/store";
import type { PathNodeDef, UnitDef } from "@/lib/types";
import { cn } from "@/lib/utils";
import { ArrowDownIcon, ArrowLeftIcon, GemIcon, GuidebookIcon, SpeakerIcon } from "../icons";
import { HeartsPanel } from "../layout/StatsBar";
import { Mascot, MascotCompanion, useMascotReaction } from "../Mascot";
import { Button } from "../ui/Button";
import { Modal, ProgressBar, toast } from "../ui/primitives";
import { PathNode, SLOT } from "./PathNode";

function unitStyle(unit: UnitDef): CSSProperties {
  const c = UNIT_COLORS[unit.color];
  return { "--unit": c.main, "--unit-dark": c.dark } as CSSProperties;
}

/* Path geometry. Every node gets the same slot (SLOT) and the same vertical
 * step, and swings left/right on a smooth sine, so spacing is uniform. */
const STEP = 120; // centre-to-centre vertical distance
const SWING = 70; // max horizontal offset from the column centre
const CURRENT_GAP = 40; // extra room above the current node for its "Start" bubble
const PAD_TOP = 40;
const PAD_BOTTOM = 24;

function swing(i: number, side: 1 | -1) {
  return Math.round(side * SWING * Math.sin((i * Math.PI) / 4));
}

interface UnitLayout {
  nodes: { x: number; y: number }[]; // slot centres, x relative to the column centre
  height: number;
  /** Where the companion stands: beside the swing, on the opposite side. */
  mascot: { y: number; side: 1 | -1 };
}

function layoutUnit(unit: UnitDef, ui: number, currentNodeId: string | undefined): UnitLayout {
  const side: 1 | -1 = ui % 2 === 0 ? -1 : 1;
  const currentIdx = unit.nodes.findIndex((n) => n.id === currentNodeId);
  const nodes = unit.nodes.map((_, i) => ({
    x: swing(i, side),
    y: PAD_TOP + SLOT / 2 + i * STEP + (currentIdx >= 0 && i >= currentIdx ? CURRENT_GAP : 0),
  }));
  const height = nodes[nodes.length - 1].y + SLOT / 2 + PAD_BOTTOM;
  return { nodes, height, mascot: { y: nodes[2]?.y ?? nodes[0].y, side: side === 1 ? -1 : 1 } };
}

/** Smooth S-curves through the node centres; completed stretches are green. */
function PathTrack({ layout, done }: { layout: UnitLayout; done: boolean[] }) {
  const w = 2 * (SWING + SLOT);
  const cx = w / 2;
  return (
    <svg
      aria-hidden
      className="pointer-events-none absolute left-1/2 top-0 -translate-x-1/2"
      width={w}
      height={layout.height}
      viewBox={`0 0 ${w} ${layout.height}`}
    >
      {layout.nodes.slice(1).map((b, i) => {
        const a = layout.nodes[i];
        const my = (a.y + b.y) / 2;
        const d = `M${cx + a.x} ${a.y} C${cx + a.x} ${my} ${cx + b.x} ${my} ${cx + b.x} ${b.y}`;
        return (
          <path
            key={i}
            d={d}
            fill="none"
            stroke={done[i] ? "var(--green)" : "var(--border)"}
            strokeOpacity={done[i] ? 0.35 : 1}
            strokeWidth={10}
            strokeLinecap="round"
            strokeDasharray="0 18"
          />
        );
      })}
    </svg>
  );
}

/* Progress made since the path was last on screen (survives client navigation). */
let lastSeenLevels: number | null = null;

const MASCOT = 132;
const MASCOT_SM = 88;

export function LearningPath() {
  const s = useAppState();
  const router = useRouter();
  const course = useCourse();
  const progress = courseProgress(s);
  // Node status is computed by the server (the authority on progression).
  const status = progress.status;

  const currentNodeId = course.units
    .flatMap((u) => u.nodes)
    .find((n) => status[n.id] === "active" && n.kind !== "chest")?.id;
  const currentUnit = course.units.findIndex((u) => u.nodes.some((n) => n.id === currentNodeId));
  // Leapy keeps you company in the unit you're working on.
  const companionUnit = currentUnit >= 0 ? currentUnit : course.units.length - 1;
  const layouts = course.units.map((u, ui) => layoutUnit(u, ui, currentNodeId));

  const [openNode, setOpenNode] = useState<string | null>(null);
  const [activeUnit, setActiveUnit] = useState(0);
  const [guideUnit, setGuideUnit] = useState<UnitDef | null>(null);
  const [overview, setOverview] = useState(false);
  const [noHearts, setNoHearts] = useState(false);
  const [jump, setJump] = useState<"up" | "down" | null>(null);
  const [companion, react] = useMascotReaction({ mood: "happy", motion: "idle" });

  const unitRefs = useRef<(HTMLElement | null)[]>([]);
  const currentRef = useRef<HTMLDivElement | null>(null);

  // Close transient popovers when the route is hidden.
  useEffect(() => () => setOpenNode(null), []);

  // Greet on arrival; celebrate instead if progress was made since last time.
  const totalLevels = Object.values(progress.levels).reduce((a, n) => a + n, 0);
  const firstName = s.profile.name.split(" ")[0];
  useEffect(() => {
    const gained = lastSeenLevels !== null && totalLevels > lastSeenLevels;
    lastSeenLevels = totalLevels;
    const t = setTimeout(() => {
      if (gained) {
        react({ mood: "cheer", motion: "celebrate", message: "Great work! Weiter so! 🎉" }, 3200);
      } else {
        react(
          {
            mood: "wave",
            motion: "wave",
            message: currentNodeId ? `Hallo, ${firstName}! Ready for today's lesson?` : `Hallo, ${firstName}! You finished every unit!`,
          },
          4200,
        );
      }
    }, 350);
    return () => clearTimeout(t);
    // Only on arrival (and when the route becomes visible again).
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Sticky banner follows the unit in view; jump button tracks the current node.
  useEffect(() => {
    let raf = 0;
    const onScroll = () => {
      cancelAnimationFrame(raf);
      raf = requestAnimationFrame(() => {
        let idx = 0;
        unitRefs.current.forEach((el, i) => {
          if (el && el.getBoundingClientRect().top < 180) idx = i;
        });
        setActiveUnit(idx);
        const cur = currentRef.current?.getBoundingClientRect();
        if (!cur) return setJump(null);
        if (cur.bottom < 140) setJump("up");
        else if (cur.top > window.innerHeight - 40) setJump("down");
        else setJump(null);
      });
    };
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    window.addEventListener("resize", onScroll);
    return () => {
      cancelAnimationFrame(raf);
      window.removeEventListener("scroll", onScroll);
      window.removeEventListener("resize", onScroll);
    };
  }, [course.id, currentNodeId]);

  // Bring the current lesson into view on arrival.
  useEffect(() => {
    const t = setTimeout(() => {
      const el = currentRef.current;
      const top = el?.getBoundingClientRect().top ?? 0;
      if (el && (top < 120 || top > window.innerHeight * 0.7)) {
        el.scrollIntoView({ behavior: "instant" as ScrollBehavior, block: "center" });
      }
    }, 50);
    return () => clearTimeout(t);
  }, [course.id]);

  const scrollToCurrent = () => currentRef.current?.scrollIntoView({ behavior: "smooth", block: "center" });
  const closeNode = () => {
    setOpenNode(null);
    react(null);
  };

  // Leapy points at the node you picked in its unit.
  const toggleNode = (node: PathNodeDef, st: NodeStatus, ui: number) => {
    const opening = openNode !== node.id;
    setOpenNode(opening ? node.id : null);
    if (ui !== companionUnit) return;
    if (!opening) return react(null);
    react(
      st === "locked"
        ? { mood: "sad", motion: "hop", message: "Finish the lessons above to unlock this one!" }
        : st === "completed"
          ? { mood: "point", motion: "point", message: "Practice makes perfect!" }
          : { mood: "point", motion: "point", message: "Los geht's! You've got this." },
      0,
    );
  };

  const startLesson = (node: PathNodeDef, st: NodeStatus) => {
    if (st === "active" && s.hearts <= 0) {
      setOpenNode(null);
      setNoHearts(true);
      return;
    }
    react({ mood: "cheer", motion: "hop", message: "Viel Glück! (Good luck!)" }, 0);
    router.push(`/lesson/${node.id}`);
  };

  const onChest = (node: PathNodeDef, st: NodeStatus, ui: number) => {
    if (st === "active") {
      setOpenNode(null);
      claimChest(node.id)
        .then((gems) => {
          playSound("chest");
          toast(`You found ${gems} gems!`, "success");
          if (ui === companionUnit) react({ mood: "cheer", motion: "celebrate", message: `+${gems} gems! Toll!` }, 2800);
        })
        .catch((e) => toast(errorMessage(e), "error"));
    } else {
      toggleNode(node, st, ui);
    }
  };

  const banner = course.units[activeUnit] ?? course.units[0];

  return (
    <div className="relative">
      {/* Sticky unit banner */}
      <div className="sticky top-[66px] z-30 -mx-1 -mt-6 bg-bg px-1 pb-2 pt-6 lg:top-0">
        <UnitBanner unit={banner} onGuide={() => setGuideUnit(banner)} onOverview={() => setOverview(true)} />
      </div>

      {course.units.map((unit, ui) => {
        const layout = layouts[ui];
        const locked = status[unit.nodes[0].id] === "locked";
        const unitDone = unit.nodes.every((n) => n.kind === "chest" || status[n.id] === "completed");
        const isCompanion = ui === companionUnit;
        const m = layout.mascot;
        // Point towards the path: the arm is drawn pointing right.
        const resting = { mood: locked ? "sleep" : unitDone ? "cheer" : "happy", motion: "idle" } as const;
        const reaction = isCompanion ? companion : resting;
        return (
          <section
            key={unit.id}
            ref={(el) => {
              unitRefs.current[ui] = el;
            }}
            style={unitStyle(unit)}
            className="relative"
            aria-label={`Unit ${unit.number}: ${unit.title}`}
          >
            {ui > 0 && (
              <div className="mb-2 mt-8 flex items-center gap-4">
                <div className="h-[2px] flex-1 bg-line" />
                <h3 className="max-w-[70%] text-center text-[19px] font-bold text-muted">{unit.title}</h3>
                <div className="h-[2px] flex-1 bg-line" />
              </div>
            )}

            <div className="relative" style={{ height: layout.height }}>
              <PathTrack layout={layout} done={unit.nodes.map((n) => status[n.id] === "completed")} />

              {/* Leapy beside the curve (smaller on phones) */}
              <div
                className="absolute left-[var(--mx-m)] top-[var(--my-m)] z-10 sm:left-[var(--mx)] sm:top-[var(--my)]"
                style={
                  {
                    "--my": `${m.y - MASCOT / 2}px`,
                    "--my-m": `${m.y - MASCOT_SM / 2}px`,
                    "--mx": m.side === 1 ? `calc(50% + ${SWING - 10}px)` : `calc(50% - ${SWING - 10 + MASCOT}px)`,
                    "--mx-m": m.side === 1 ? `calc(50% + ${SWING - 10}px)` : `calc(50% - ${SWING - 10 + MASCOT_SM}px)`,
                  } as CSSProperties
                }
              >
                <MascotCompanion
                  reaction={reaction}
                  onReact={isCompanion ? react : undefined}
                  size={MASCOT}
                  mascotClassName="max-sm:h-[88px] max-sm:w-[88px]"
                  bubbleClassName={cn(
                    "max-sm:max-w-[170px] max-sm:translate-x-0",
                    m.side === 1 ? "max-sm:left-auto max-sm:right-0" : "max-sm:left-0",
                  )}
                  muted={locked}
                  flip={reaction.mood === "point" && m.side === 1}
                />
              </div>

              {unit.nodes.map((node, ni) => {
                const st = status[node.id];
                const isCurrent = node.id === currentNodeId;
                const done = progress.levels[node.id] ?? 0;
                const pos = layout.nodes[ni];
                return (
                  <PathNode
                    key={node.id}
                    node={node}
                    status={st}
                    done={done}
                    isCurrent={isCurrent}
                    style={{ left: `calc(50% + ${pos.x - SLOT / 2}px)`, top: pos.y - SLOT / 2 }}
                    open={openNode === node.id}
                    onClose={closeNode}
                    nodeRef={
                      isCurrent
                        ? (el) => {
                            currentRef.current = el;
                          }
                        : undefined
                    }
                    onToggle={() => (node.kind === "chest" ? onChest(node, st, ui) : toggleNode(node, st, ui))}
                    popover={<NodePopover node={node} status={st} done={done} onStart={() => startLesson(node, st)} />}
                  />
                );
              })}
            </div>
          </section>
        );
      })}

      {/* End of course */}
      <div className="mt-10 flex flex-col items-center gap-3 rounded-2xl border-2 border-dashed border-line p-8 text-center">
        <Mascot mood="talk" size={96} />
        <p className="text-xl font-extrabold text-ink-strong">More units coming soon!</p>
        <p className="text-muted-strong dark:text-ink">
          You&apos;re on track to finish {course.language} Section {course.units.at(-1)!.section}.
        </p>
      </div>

      {/* Jump to current lesson */}
      <div className="pointer-events-none sticky bottom-24 z-20 flex justify-end md:bottom-8">
        {jump && (
          <button
            onClick={scrollToCurrent}
            aria-label="Jump to current lesson"
            className="pointer-events-auto flex h-14 w-14 animate-pop-in items-center justify-center rounded-2xl border-2 border-b-4 border-line bg-bg text-duo-blue transition-colors hover:bg-hover active:translate-y-[2px] active:border-b-2"
          >
            <ArrowDownIcon size={26} className={jump === "up" ? "rotate-180" : ""} />
          </button>
        )}
      </div>

      <GuidebookModal unit={guideUnit} ttsLang={course.ttsLang} onClose={() => setGuideUnit(null)} />
      <CourseOverview
        open={overview}
        onClose={() => setOverview(false)}
        onPick={(i) => {
          setOverview(false);
          unitRefs.current[i]?.scrollIntoView({ behavior: "smooth", block: "start" });
        }}
      />
      <Modal open={noHearts} onClose={() => setNoHearts(false)} className="max-w-[420px] p-0">
        <HeartsPanel />
      </Modal>
    </div>
  );
}

/* ------------------------------------------------------------------ */

function UnitBanner({ unit, onGuide, onOverview }: { unit: UnitDef; onGuide: () => void; onOverview: () => void }) {
  return (
    <div
      style={unitStyle(unit)}
      className="flex items-center justify-between gap-3 rounded-2xl bg-[var(--unit)] py-4 pl-4 pr-3 text-white shadow-[0_4px_0_var(--unit-dark)] transition-colors duration-300 sm:pl-5"
    >
      <div className="min-w-0">
        <button
          onClick={onOverview}
          className="flex items-center gap-2 text-[15px] font-extrabold uppercase tracking-[0.5px] text-white/80 hover:text-white"
        >
          <ArrowLeftIcon size={18} />
          Section {unit.section}, Unit {unit.number}
        </button>
        <h1 className="mt-1 truncate text-[20px] font-extrabold leading-tight sm:text-[22px]">{unit.title}</h1>
      </div>
      <button
        onClick={onGuide}
        className="flex h-[50px] shrink-0 items-center gap-2.5 rounded-2xl border-2 border-b-4 border-black/20 px-3 text-[15px] font-extrabold uppercase tracking-[0.8px] transition-colors hover:bg-white/10 active:translate-y-[2px] active:border-b-2 sm:px-4"
      >
        <GuidebookIcon size={26} className="text-white" />
        <span className="hidden sm:inline">Guidebook</span>
      </button>
    </div>
  );
}

function NodePopover({
  node,
  status,
  done,
  onStart,
}: {
  node: PathNodeDef;
  status: NodeStatus;
  done: number;
  onStart: () => void;
}) {
  const locked = status === "locked";
  const completed = status === "completed";
  const xp = xpLabel(node.kind, completed);
  return (
    <div className="relative" style={{ "--unit": "var(--green)" } as CSSProperties}>
      <span
        className={cn(
          "absolute -top-2 left-1/2 h-4 w-4 -translate-x-1/2 rotate-45",
          locked ? "border-l-2 border-t-2 border-line bg-bg-soft" : "bg-duo-green",
        )}
      />
      <div className={cn("relative rounded-2xl p-4 shadow-[var(--shadow-pop)]", locked ? "border-2 border-line bg-bg-soft" : "bg-duo-green")}>
        <h3 className={cn("text-[19px] font-extrabold", locked ? "text-muted-strong dark:text-muted" : "text-white")}>
          {node.title}
        </h3>
        <p className={cn("mb-4 mt-1 text-[17px] font-semibold", locked ? "text-muted" : "text-white/90")}>
          {locked
            ? "Complete all levels above to unlock this!"
            : node.kind === "chest"
              ? "Reach this chest to open it!"
              : completed
                ? "You completed this! Practice to keep it fresh."
                : `Lesson ${Math.min(done + 1, node.levels)} of ${node.levels}`}
        </p>
        {locked ? (
          <Button variant="locked" className="w-full" disabled>
            Locked
          </Button>
        ) : node.kind === "chest" ? null : (
          <Button variant="white" className="w-full" onClick={onStart}>
            {completed ? "Practice" : done > 0 ? "Continue" : "Start"} +{xp} XP
          </Button>
        )}
      </div>
    </div>
  );
}

function GuidebookModal({ unit, ttsLang, onClose }: { unit: UnitDef | null; ttsLang: string; onClose: () => void }) {
  return (
    <Modal open={!!unit} onClose={onClose} className="max-h-[85vh] max-w-2xl overflow-y-auto p-0">
      {unit && (
        <div style={unitStyle(unit)}>
          <div className="rounded-t-2xl bg-[var(--unit)] p-6 pr-12 text-white">
            <p className="text-[15px] font-extrabold uppercase tracking-[0.8px] text-white/80">
              Section {unit.section}, Unit {unit.number} guidebook
            </p>
            <h2 className="mt-1 text-2xl font-extrabold">{unit.title}</h2>
            <p className="mt-1 text-white/90">{unit.description}</p>
          </div>
          <div className="space-y-6 p-6">
            <div>
              <h3 className="mb-3 text-xl font-extrabold text-ink-strong">Key phrases</h3>
              <div className="space-y-3">
                {unit.sentences.slice(0, 5).map((sen) => (
                  <div key={sen.target} className="flex items-center gap-4 rounded-2xl border-2 border-line p-4">
                    <button
                      aria-label={`Listen to ${sen.target}`}
                      onClick={() => speak(sen.target, ttsLang)}
                      className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-duo-blue text-white shadow-[0_3px_0_var(--blue-dark)] active:translate-y-[3px] active:shadow-none"
                    >
                      <SpeakerIcon size={22} />
                    </button>
                    <div>
                      <p className="text-[17px] font-extrabold text-ink-strong">{sen.target}</p>
                      <p className="text-muted-strong dark:text-muted">{sen.english}</p>
                    </div>
                  </div>
                ))}
              </div>
            </div>
            <div>
              <h3 className="mb-3 text-xl font-extrabold text-ink-strong">Vocabulary</h3>
              <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
                {unit.vocab.map((v) => (
                  <button
                    key={v.target}
                    onClick={() => speak(v.target, ttsLang)}
                    className="rounded-xl border-2 border-line p-3 text-left transition-colors hover:bg-hover"
                  >
                    <span className="text-2xl">{v.emoji}</span>
                    <p className="font-extrabold text-ink-strong">{v.target}</p>
                    <p className="text-sm text-muted-strong dark:text-muted">{v.english}</p>
                  </button>
                ))}
              </div>
            </div>
            <div>
              <h3 className="mb-3 text-xl font-extrabold text-ink-strong">Tips</h3>
              {unit.tips.map((t) => (
                <div key={t.title} className="mb-3 rounded-2xl bg-bg-soft p-4">
                  <p className="font-extrabold text-[var(--unit)]">{t.title}</p>
                  <p className="mt-1 text-ink">{t.body}</p>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}
    </Modal>
  );
}

function CourseOverview({ open, onClose, onPick }: { open: boolean; onClose: () => void; onPick: (i: number) => void }) {
  const s = useAppState();
  const course = useCourse(s.activeCourse);
  const p = courseProgress(s);
  return (
    <Modal open={open} onClose={onClose} className="max-h-[85vh] max-w-lg overflow-y-auto">
      <h2 className="mb-1 text-2xl font-extrabold text-ink-strong">{course.language} course</h2>
      <p className="mb-5 text-muted-strong dark:text-ink">Jump to any unit in your path</p>
      <div className="space-y-3">
        {course.units.map((u, i) => {
          const lessons = u.nodes.filter((n) => n.kind !== "chest");
          const total = lessons.reduce((a, n) => a + n.levels, 0);
          const doneLv = lessons.reduce((a, n) => a + Math.min(n.levels, p.levels[n.id] ?? 0), 0);
          return (
            <button
              key={u.id}
              onClick={() => onPick(i)}
              style={unitStyle(u)}
              className="flex w-full items-center gap-4 rounded-2xl border-2 border-b-4 border-line p-4 text-left transition-colors hover:bg-hover active:translate-y-[2px] active:border-b-2"
            >
              <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-[var(--unit)] text-lg font-black text-white">
                {u.number}
              </span>
              <div className="min-w-0 flex-1">
                <p className="text-xs font-extrabold uppercase tracking-[0.8px] text-muted">Section {u.section}</p>
                <p className="truncate font-extrabold text-ink-strong">{u.title}</p>
                <ProgressBar value={doneLv} max={total} height={10} color="var(--unit)" className="mt-2" />
              </div>
              {doneLv === total && <GemIcon size={22} />}
            </button>
          );
        })}
      </div>
    </Modal>
  );
}
