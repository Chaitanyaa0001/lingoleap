import Link from "next/link";
import type { ReactNode } from "react";
import { Wordmark } from "../Logo";
import { ButtonLink } from "../ui/Button";
import { SiteFooter } from "./SiteFooter";

/** Shared layout for the short legal pages. */
export function LegalPage({ title, updated, children }: { title: string; updated: string; children: ReactNode }) {
  return (
    <div className="flex min-h-dvh flex-col bg-bg">
      <header className="border-b-2 border-line">
        <div className="mx-auto flex h-[72px] max-w-[1120px] items-center justify-between px-4 sm:px-6">
          <Link href="/" aria-label="LingoLeap home">
            <Wordmark />
          </Link>
          <ButtonLink href="/learn" className="h-11 px-4">
            Get started
          </ButtonLink>
        </div>
      </header>
      <main className="mx-auto w-full max-w-[720px] flex-1 px-4 py-12 sm:px-6">
        <h1 className="text-[36px] font-black text-ink-strong">{title}</h1>
        <p className="mt-1 text-[14px] font-bold text-muted">Last updated {updated}</p>
        <div className="mt-8 space-y-5 text-[17px] leading-relaxed text-muted-strong dark:text-ink [&_h2]:mt-8 [&_h2]:text-[21px] [&_h2]:font-extrabold [&_h2]:text-ink-strong">
          {children}
        </div>
      </main>
      <SiteFooter />
    </div>
  );
}
