import { MobileNav, Sidebar } from "@/components/layout/nav";
import { StatsBar } from "@/components/layout/StatsBar";
import { StateGate } from "@/components/StateGate";

/**
 * `children` is always rendered (Cache Components validates that each
 * segment renders for instant navigation). Data-dependent parts wait for the
 * learner state through their own <StateGate>; the page content shows the
 * loading/error screen (see PageColumns).
 */
export default function MainLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="min-h-screen">
      <StateGate
        fallback={
          <aside className="fixed inset-y-0 left-0 z-40 hidden w-[88px] border-r-2 border-line bg-bg md:block xl:w-[280px]" />
        }
      >
        <Sidebar />
      </StateGate>
      {/* Mobile / tablet-portrait top bar with stats */}
      <header className="sticky top-0 z-30 border-b-2 border-line bg-bg px-3 lg:hidden md:ml-[88px]">
        <StateGate fallback={<div className="h-16" />}>
          <StatsBar className="mx-auto h-16 max-w-[600px]" />
        </StateGate>
      </header>
      <main className="pb-24 md:pb-0 md:pl-[88px] xl:pl-[280px]">{children}</main>
      <StateGate fallback={null}>
        <MobileNav />
      </StateGate>
    </div>
  );
}
