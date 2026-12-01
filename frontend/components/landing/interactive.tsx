"use client";

import { useEffect, type CSSProperties, type ReactNode } from "react";
import { cn } from "@/lib/utils";
import { BoltIcon, ChestArt, Flag, FlameIcon, GemIcon, HeartIcon } from "../icons";
import { Mascot, MascotCompanion, useMascotReaction } from "../Mascot";
import { toast } from "../ui/primitives";

/** Accounts aren't implemented yet: every visitor uses the demo learner. */
export function LoginButton({ className }: { className?: string }) {
  return (
    <button
      type="button"
      onClick={() => toast("Accounts are coming soon. For now, LingoLeap runs with a built-in demo learner.", "info")}
      className={cn(
        "h-11 rounded-2xl border-2 border-b-4 border-line px-4 text-[14px] font-extrabold uppercase tracking-[0.8px] text-duo-blue transition-colors hover:bg-hover active:translate-y-[2px] active:border-b-2",
        className,
      )}
    >
      Log in
    </button>
  );
}

function Floating({
  children,
  className,
  delay = 0,
  rotate = 0,
}: {
  children: ReactNode;
  className: string;
  delay?: number;
  rotate?: number;
}) {
  return (
    <div
      aria-hidden
      className={cn("absolute animate-hero-float", className)}
      style={{ animationDelay: `${delay}s`, "--r": `${rotate}deg` } as CSSProperties}
    >
      {children}
    </div>
  );
}

function Chip({ children, className }: { children: ReactNode; className?: string }) {
  return (
    <span
      className={cn(
        "block whitespace-nowrap rounded-2xl border-2 border-b-4 border-line bg-bg px-3.5 py-2 text-[15px] font-extrabold text-ink-strong shadow-[var(--shadow-pop)] sm:text-[17px]",
        className,
      )}
    >
      {children}
    </span>
  );
}

/** Hero illustration: Leapy greets visitors, surrounded by floating German words and rewards. */
export function HeroArt() {
  const [reaction, react] = useMascotReaction({ mood: "happy", motion: "idle" });
  useEffect(() => {
    const t = setTimeout(() => react({ mood: "wave", motion: "wave", message: "Hallo! Ich bin Leapy. (Hi! I'm Leapy.)" }, 4500), 500);
    return () => clearTimeout(t);
  }, [react]);

  return (
    <div className="relative mx-auto aspect-square w-full max-w-[460px]">
      {/* Backdrop */}
      <div aria-hidden className="absolute inset-[8%] rounded-full bg-[var(--correct-bg)] opacity-80 dark:bg-[#1d3a1a]" />
      <div aria-hidden className="absolute inset-[20%] rounded-full border-4 border-dashed border-duo-green/25" />

      <Floating className="left-[2%] top-[14%] hidden sm:block" delay={0} rotate={-6}>
        <Chip>Hallo!</Chip>
      </Floating>
      <Floating className="right-[0%] top-[6%] hidden sm:block" delay={1.2} rotate={5}>
        <Chip className="text-duo-blue">Danke!</Chip>
      </Floating>
      <Floating className="bottom-[22%] left-[-2%] hidden sm:block" delay={2.1} rotate={4}>
        <Chip className="text-duo-purple">Guten Morgen!</Chip>
      </Floating>
      <Floating className="bottom-[14%] right-[2%]" delay={0.6} rotate={-5}>
        <Chip className="text-duo-orange">Tschüss!</Chip>
      </Floating>

      <Floating className="left-[18%] top-[2%]" delay={1.8} rotate={-12}>
        <FlameIcon size={40} active />
      </Floating>
      <Floating className="right-[16%] top-[30%]" delay={0.9} rotate={10}>
        <GemIcon size={36} />
      </Floating>
      <Floating className="left-[8%] top-[46%]" delay={2.6} rotate={-8}>
        <HeartIcon size={34} filled />
      </Floating>
      <Floating className="bottom-[2%] left-[30%]" delay={1.5} rotate={6}>
        <BoltIcon size={36} />
      </Floating>
      <Floating className="bottom-[4%] right-[24%] hidden sm:block" delay={0.3} rotate={-4}>
        <ChestArt size={52} />
      </Floating>
      <Floating className="right-[4%] top-[50%]" delay={2.3} rotate={8}>
        <Flag code="de" width={44} />
      </Floating>

      <div className="absolute inset-0 flex items-center justify-center pt-[6%]">
        <MascotCompanion
          reaction={reaction}
          onReact={react}
          size={260}
          mascotClassName="h-auto w-[56vw] max-w-[260px] sm:w-[260px]"
          bubbleClassName="mb-0 max-w-[240px]"
        />
      </div>
    </div>
  );
}

/** Leapy cheering in the final call to action. */
export function CtaMascot() {
  return <Mascot mood="cheer" motion="celebrate" size={150} interactive className="shrink-0" />;
}
