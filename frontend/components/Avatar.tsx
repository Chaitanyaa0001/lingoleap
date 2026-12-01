import { cn } from "@/lib/utils";

/** Letter or emoji avatar, matching the reference leaderboard/profile style. */
export function Avatar({
  name,
  color,
  emoji,
  size = 48,
  dashed,
  status,
  className,
}: {
  name: string;
  color: string;
  emoji?: string;
  size?: number;
  dashed?: boolean;
  status?: string | null;
  className?: string;
}) {
  const initial = (name.trim()[0] ?? "?").toUpperCase();
  if (dashed) {
    return (
      <span
        className={cn("inline-flex items-center justify-center rounded-full border-2 border-dashed font-extrabold", className)}
        style={{ width: size, height: size, borderColor: "var(--muted)", color: "var(--muted-strong)", fontSize: size * 0.42 }}
      >
        {initial}
      </span>
    );
  }
  return (
    <span className={cn("relative inline-flex shrink-0", className)} style={{ width: size, height: size }}>
      <span
        className="inline-flex h-full w-full items-center justify-center rounded-full font-extrabold text-white"
        style={{
          background: emoji ? `color-mix(in srgb, ${color} 30%, white)` : color,
          fontSize: emoji ? size * 0.55 : size * 0.42,
        }}
      >
        {emoji ?? initial}
      </span>
      {status && (
        <span
          className="absolute -right-1.5 -top-1.5 flex items-center justify-center rounded-full border-2 border-bg bg-bg-soft"
          style={{ width: size * 0.55, height: size * 0.55, fontSize: size * 0.3 }}
        >
          {status}
        </span>
      )}
    </span>
  );
}
