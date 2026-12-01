import { UPCOMING_LANGUAGES } from "@/lib/display";
import { cn } from "@/lib/utils";
import { Flag } from "./icons";

function SoonBadge({ className }: { className?: string }) {
  return (
    <span
      className={cn(
        "shrink-0 whitespace-nowrap rounded-lg bg-bg-soft px-2 py-0.5 text-[11px] font-extrabold uppercase tracking-[0.5px] text-muted-strong dark:text-muted",
        className,
      )}
    >
      Coming soon
    </span>
  );
}

/**
 * Languages that aren't available yet. Display only: German is the one
 * seeded course, so these rows can't be selected.
 */
export function ComingSoonLanguages({ variant = "list", className }: { variant?: "list" | "grid"; className?: string }) {
  if (variant === "grid") {
    return (
      <ul className={cn("flex flex-wrap justify-center gap-3", className)}>
        <li className="flex w-[calc(50%-6px)] flex-col items-center gap-2 rounded-2xl border-2 border-b-4 border-duo-green sm:w-[140px] bg-[var(--correct-bg)] p-4 text-center">
          <Flag code="de" width={56} />
          <span className="text-[17px] font-extrabold text-ink-strong">German</span>
          <span className="whitespace-nowrap rounded-lg bg-duo-green px-2 py-0.5 text-[11px] font-extrabold uppercase tracking-[0.5px] text-white">
            Available now
          </span>
        </li>
        {UPCOMING_LANGUAGES.map((l) => (
          <li
            key={l.language}
            aria-label={`${l.language}: coming soon`}
            className="flex w-[calc(50%-6px)] flex-col items-center gap-2 rounded-2xl border-2 border-b-4 border-line p-4 text-center sm:w-[140px]"
          >
            <Flag code={l.flag} width={56} className="opacity-60 grayscale-[35%]" />
            <span className="text-[17px] font-extrabold text-muted-strong dark:text-ink">{l.language}</span>
            <SoonBadge />
          </li>
        ))}
      </ul>
    );
  }
  return (
    <ul className={cn("divide-y-2 divide-line", className)}>
      {UPCOMING_LANGUAGES.map((l) => (
        <li key={l.language} className="flex items-center gap-3 py-2.5" aria-label={`${l.language}: coming soon`}>
          <Flag code={l.flag} width={32} className="opacity-60 grayscale-[35%]" />
          <div className="min-w-0 flex-1">
            <p className="text-[15px] font-extrabold text-muted-strong dark:text-ink">{l.language}</p>
            <p className="truncate text-[12px] font-bold text-muted">{l.note}</p>
          </div>
          <SoonBadge />
        </li>
      ))}
    </ul>
  );
}
