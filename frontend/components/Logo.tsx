function FrogMark({ size = 40, className }: { size?: number; className?: string }) {
  return (
    <svg width={size} height={size} viewBox="0 0 40 40" className={className} aria-hidden>
      <circle cx="12" cy="12" r="8" fill="#58cc02" />
      <circle cx="28" cy="12" r="8" fill="#58cc02" />
      <ellipse cx="20" cy="25" rx="16" ry="13" fill="#58cc02" />
      <circle cx="12" cy="12" r="5" fill="#fff" />
      <circle cx="28" cy="12" r="5" fill="#fff" />
      <circle cx="13" cy="12.5" r="2.6" fill="#1f2d33" />
      <circle cx="29" cy="12.5" r="2.6" fill="#1f2d33" />
      <path d="M13 26q7 6 14 0" stroke="#1f2d33" strokeWidth="2.6" strokeLinecap="round" fill="none" />
    </svg>
  );
}

/** Sidebar logo: full text on wide screens, frog mark when the sidebar is collapsed. */
export function Logo() {
  return (
    <>
      <span className="hidden text-[32px] font-black leading-none tracking-[-1px] text-duo-green xl:inline">lingoleap</span>
      <FrogMark className="xl:hidden" />
      <span className="sr-only xl:hidden">LingoLeap</span>
    </>
  );
}

/** Frog mark + wordmark, for the marketing pages. */
export function Wordmark({ size = "md" }: { size?: "md" | "sm" }) {
  return (
    <span className="flex items-center gap-2">
      <FrogMark size={size === "md" ? 36 : 30} />
      <span className={size === "md" ? "text-[28px] font-black leading-none tracking-[-1px] text-duo-green" : "text-[22px] font-black leading-none tracking-[-0.5px] text-duo-green"}>
        lingoleap
      </span>
    </span>
  );
}
