import { Mascot } from "@/components/Mascot";
import { ButtonLink } from "@/components/ui/Button";

export default function NotFound() {
  return (
    <main className="flex min-h-dvh flex-col items-center justify-center gap-4 px-4 text-center">
      <Mascot mood="sad" size={160} />
      <h1 className="text-[28px] font-extrabold text-ink-strong">Page not found</h1>
      <p className="text-[17px] text-muted-strong">Oops! This page hopped away.</p>
      <ButtonLink href="/learn" className="mt-2">
        Back to learning
      </ButtonLink>
    </main>
  );
}
