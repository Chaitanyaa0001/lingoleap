import Link from "next/link";
import { Wordmark } from "../Logo";

export const FOOTER_LINKS = [
  { href: "/#about", label: "About" },
  { href: "/#features", label: "Features" },
  { href: "/privacy", label: "Privacy" },
  { href: "/terms", label: "Terms" },
];

/** Footer for the landing and legal pages. */
export function SiteFooter() {
  return (
    <footer className="border-t-2 border-line bg-bg-soft">
      <div className="mx-auto flex max-w-[1120px] flex-col items-center gap-6 px-4 py-10 sm:px-6 md:flex-row md:justify-between">
        <div className="text-center md:text-left">
          <Link href="/" aria-label="LingoLeap home">
            <Wordmark size="sm" />
          </Link>
          <p className="mt-2 text-[14px] font-bold text-muted">Learn German, one leap at a time.</p>
        </div>
        <nav aria-label="Footer" className="flex flex-wrap justify-center gap-x-8 gap-y-3">
          {FOOTER_LINKS.map((l) => (
            <Link
              key={l.href}
              href={l.href}
              className="text-[14px] font-extrabold uppercase tracking-[0.8px] text-muted-strong transition-colors hover:text-duo-green dark:text-muted"
            >
              {l.label}
            </Link>
          ))}
        </nav>
      </div>
      <p className="pb-8 text-center text-[13px] font-bold text-muted">© 2026 LingoLeap · An independent project, not affiliated with any other language app.</p>
    </footer>
  );
}
