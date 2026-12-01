import type { Metadata } from "next";
import Link from "next/link";
import type { ReactNode } from "react";
import {
  BookGlyph,
  BookIcon,
  BoltIcon,
  ChestArt,
  FlameIcon,
  GemIcon,
  HeadphonesGlyph,
  HeartIcon,
  LeaderboardIcon,
  SpeakerIcon,
  StarGlyph,
  TargetIcon,
  TrophyGlyph,
} from "@/components/icons";
import { CtaMascot, HeroArt, LoginButton } from "@/components/landing/interactive";
import { SiteFooter } from "@/components/landing/SiteFooter";
import { Wordmark } from "@/components/Logo";
import { ComingSoonLanguages } from "@/components/ComingSoonLanguages";
import { Mascot } from "@/components/Mascot";
import { BackendWakeupScreen } from "@/components/BackendWakeupScreen";
import { ButtonLink } from "@/components/ui/Button";

export const metadata: Metadata = {
  title: { absolute: "LingoLeap - Learn German one leap at a time" },
  description:
    "Build your German vocabulary, master grammar, and develop real-world language skills through fun, interactive lessons. Made for English speakers.",
};

const NAV = [
  { href: "/", label: "Home" },
  { href: "#how-it-works", label: "How it works" },
  { href: "#about", label: "About" },
];

export default function Home() {
  const page = (
    <div className="min-h-dvh overflow-x-clip bg-bg">
      {/* A. Navigation */}
      <header className="sticky top-0 z-40 border-b-2 border-line bg-bg/95 backdrop-blur supports-[backdrop-filter]:bg-bg/85">
        <div className="mx-auto flex h-[72px] max-w-[1120px] items-center justify-between gap-4 px-4 sm:px-6">
          <Link href="/" aria-label="LingoLeap home">
            <Wordmark />
          </Link>
          <nav aria-label="Main" className="hidden items-center gap-8 md:flex">
            {NAV.map((n) => (
              <a
                key={n.href}
                href={n.href}
                className="text-[15px] font-extrabold uppercase tracking-[0.8px] text-muted-strong transition-colors hover:text-duo-green dark:text-muted"
              >
                {n.label}
              </a>
            ))}
          </nav>
          <div className="flex items-center gap-2 sm:gap-3">
            <LoginButton className="hidden sm:block" />
            <ButtonLink href="/learn" className="h-11 whitespace-nowrap px-3.5 text-[14px] sm:px-5 sm:text-[15px]">
              Get started
            </ButtonLink>
          </div>
        </div>
      </header>

      <main>
        {/* B. Hero */}
        <section className="mx-auto grid max-w-[1120px] items-center gap-6 px-4 pb-16 pt-8 sm:px-6 lg:grid-cols-[1.05fr_1fr] lg:gap-10 md:pb-24 md:pt-16">
          <div className="order-2 text-center lg:order-1 lg:text-left">
            <p className="mb-4 inline-flex items-center gap-2 rounded-full bg-bg-soft px-3 py-1 text-[13px] font-extrabold uppercase tracking-[0.8px] text-muted-strong dark:text-muted">
              English → German
            </p>
            <h1 className="text-[34px] font-black leading-[1.08] tracking-[-0.5px] text-ink-strong min-[400px]:text-[38px] sm:text-[50px] lg:text-[54px]">
              Learn German.
              <br />
              <span className="whitespace-nowrap text-duo-green">One Leap at a Time.</span>
            </h1>
            <p className="mx-auto mt-5 max-w-[520px] text-[18px] leading-relaxed text-muted-strong lg:mx-0 md:text-[20px] dark:text-ink">
              Build your German vocabulary, master grammar, and develop real-world language skills through fun, interactive lessons.
            </p>
            <div className="mx-auto mt-8 flex max-w-[360px] flex-col gap-3 sm:max-w-none sm:flex-row sm:justify-center lg:justify-start">
              <ButtonLink href="/learn" className="h-[52px] px-8 text-[16px]">
                Start learning
              </ButtonLink>
              <ButtonLink href="#how-it-works" variant="outline" className="h-[52px] px-6 text-[16px]">
                Explore how it works
              </ButtonLink>
            </div>
            <p className="mt-5 text-[14px] font-bold text-muted">Free · No sign-up needed · Works in your browser</p>
          </div>
          <div className="order-1 lg:order-2">
            <HeroArt />
          </div>
        </section>

        {/* Languages */}
        <section id="languages" aria-labelledby="languages-title" className="scroll-mt-20 border-t-2 border-line py-14 md:py-20">
          <div className="mx-auto max-w-[1120px] px-4 sm:px-6">
            <div className="text-center">
              <p className="text-[14px] font-extrabold uppercase tracking-[1px] text-duo-green">Languages</p>
              <h2 id="languages-title" className="mt-2 text-[32px] font-black leading-tight text-ink-strong sm:text-[40px]">
                German is ready. More are on the way.
              </h2>
              <p className="mx-auto mt-3 max-w-[560px] text-[18px] text-muted-strong dark:text-ink">
                Start with German today. English, Spanish, French, Italian, Japanese and Portuguese courses are coming soon.
              </p>
            </div>
            <ComingSoonLanguages variant="grid" className="mx-auto mt-10" />
          </div>
        </section>

        {/* C. How it works */}
        <section id="how-it-works" className="scroll-mt-20 border-t-2 border-line bg-bg-soft py-16 md:py-24">
          <div className="mx-auto max-w-[1120px] px-4 sm:px-6">
            <SectionHeading eyebrow="How it works" title="Three steps to real German" />
            <ol className="mt-12 grid gap-6 md:grid-cols-3">
              <Step
                n={1}
                title="Follow your learning path"
                text="Progress through structured German lessons, unit by unit, from ordering coffee to talking about the weather."
                art={<PathArt />}
              />
              <Step
                n={2}
                title="Practise every day"
                text="Short sessions build your vocabulary, grammar, listening and pronunciation, a few minutes at a time."
                art={
                  <div className="flex items-center gap-3">
                    <ArtTile color="var(--blue)" dark="var(--blue-dark)">
                      <SpeakerIcon size={30} />
                    </ArtTile>
                    <ArtTile color="var(--purple)" dark="var(--purple-dark)">
                      <HeadphonesGlyph size={30} />
                    </ArtTile>
                    <ArtTile color="var(--orange)" dark="var(--orange-dark)">
                      <BookGlyph size={30} />
                    </ArtTile>
                  </div>
                }
              />
              <Step
                n={3}
                title="Earn rewards"
                text="Collect XP, keep your streak alive, open treasure chests and unlock achievements as you improve."
                art={
                  <div className="flex items-end gap-3">
                    <FlameIcon size={52} active />
                    <ChestArt size={64} />
                    <GemIcon size={46} />
                  </div>
                }
              />
            </ol>
          </div>
        </section>

        {/* D. Features */}
        <section id="features" className="scroll-mt-20 py-16 md:py-24">
          <div className="mx-auto max-w-[1120px] px-4 sm:px-6">
            <SectionHeading eyebrow="Features" title="Everything you need to learn German" />
            <ul className="mt-12 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
              <Feature icon={<BookIcon size={34} />} title="Interactive German lessons">
                Translate, match, fill in the blanks and build sentences from word tiles. Every answer is checked instantly.
              </Feature>
              <Feature icon={<TargetIcon size={34} />} title="Vocabulary practice">
                Review the words you&apos;ve learned and the mistakes you&apos;ve made, so new words actually stick.
              </Feature>
              <Feature icon={<SpeakerBadge />} title="Listening & pronunciation">
                Hear every sentence spoken by a German voice, then say it yourself and get feedback on your pronunciation.
              </Feature>
              <Feature icon={<FlameIcon size={34} active />} title="Daily streaks & XP">
                Earn XP for every lesson, set a daily goal and build a streak that keeps you coming back.
              </Feature>
              <Feature icon={<StarBadge />} title="Gamified learning path">
                A winding path of lessons, stories, listening drills, chests and unit trophies to unlock one by one.
              </Feature>
              <Feature icon={<LeaderboardIcon size={34} />} title="Progress tracking">
                See your words learned, weekly XP, league rank, quests and achievements all in one place.
              </Feature>
            </ul>
          </div>
        </section>

        {/* About */}
        <section id="about" className="scroll-mt-20 border-t-2 border-line bg-bg-soft py-16 md:py-24">
          <div className="mx-auto grid max-w-[1120px] items-center gap-10 px-4 sm:px-6 md:grid-cols-2">
            <div>
              <SectionHeading eyebrow="About LingoLeap" title="Made for English speakers learning German" align="left" />
              <p className="mt-5 text-[18px] leading-relaxed text-muted-strong dark:text-ink">
                Every instruction, hint and translation is in English, so you can focus on the German. Lessons follow the
                way you&apos;d actually use the language: in a café, meeting people, talking about family, getting around town
                and chatting about the weather.
              </p>
              <p className="mt-4 text-[18px] leading-relaxed text-muted-strong dark:text-ink">
                Your guide is Leapy, a frog who cheers you on, celebrates your wins and never judges a wrong answer.
              </p>
            </div>
            <LessonPreview />
          </div>
        </section>

        {/* E. Call to action */}
        <section className="px-4 py-16 sm:px-6 md:py-24">
          <div className="mx-auto flex max-w-[960px] flex-col items-center gap-6 rounded-[32px] bg-duo-green px-6 py-12 text-center text-white shadow-[0_8px_0_var(--green-dark)] sm:px-12 md:flex-row md:text-left">
            <CtaMascot />
            <div className="flex-1">
              <h2 className="text-[32px] font-black leading-tight sm:text-[40px]">Your German Learning Journey Starts Here.</h2>
              <p className="mt-3 text-[18px] text-white/90">Your first lesson takes about five minutes.</p>
            </div>
            <ButtonLink href="/learn" variant="white" className="h-[52px] shrink-0 px-6 text-[16px] [--unit:var(--green-dark)]">
              Start learning for free
            </ButtonLink>
          </div>
        </section>
      </main>

      {/* F. Footer */}
      <SiteFooter />
    </div>
  );
  return <BackendWakeupScreen>{page}</BackendWakeupScreen>;
}

/* ------------------------------------------------------------------ */

function SectionHeading({ eyebrow, title, align = "center" }: { eyebrow: string; title: string; align?: "center" | "left" }) {
  return (
    <div className={align === "center" ? "text-center" : ""}>
      <p className="text-[14px] font-extrabold uppercase tracking-[1px] text-duo-green">{eyebrow}</p>
      <h2 className="mt-2 text-[32px] font-black leading-tight text-ink-strong sm:text-[40px]">{title}</h2>
    </div>
  );
}

function Step({ n, title, text, art }: { n: number; title: string; text: string; art: ReactNode }) {
  return (
    <li className="flex flex-col items-center rounded-3xl border-2 border-b-4 border-line bg-bg p-6 text-center">
      <div className="flex h-[96px] items-center justify-center">{art}</div>
      <span className="mt-4 flex h-9 w-9 items-center justify-center rounded-full bg-duo-green text-[17px] font-black text-white">{n}</span>
      <h3 className="mt-3 text-[21px] font-extrabold text-ink-strong">{title}</h3>
      <p className="mt-2 text-[16px] leading-relaxed text-muted-strong dark:text-ink">{text}</p>
    </li>
  );
}

function Feature({ icon, title, children }: { icon: ReactNode; title: string; children: ReactNode }) {
  return (
    <li className="rounded-3xl border-2 border-b-4 border-line p-6 transition-transform duration-200 hover:-translate-y-1">
      <span className="flex h-14 w-14 items-center justify-center rounded-2xl bg-bg-soft">{icon}</span>
      <h3 className="mt-4 text-[19px] font-extrabold text-ink-strong">{title}</h3>
      <p className="mt-2 text-[16px] leading-relaxed text-muted-strong dark:text-ink">{children}</p>
    </li>
  );
}

function ArtTile({ children, color, dark }: { children: ReactNode; color: string; dark: string }) {
  return (
    <span
      className="flex h-[60px] w-[60px] items-center justify-center rounded-full text-white"
      style={{ background: color, boxShadow: `0 5px 0 ${dark}` }}
    >
      {children}
    </span>
  );
}

function SpeakerBadge() {
  return (
    <span className="text-duo-blue">
      <SpeakerIcon size={32} />
    </span>
  );
}

function StarBadge() {
  return (
    <span className="flex h-9 w-9 items-center justify-center rounded-full bg-duo-green text-white shadow-[0_3px_0_var(--green-dark)]">
      <StarGlyph size={22} />
    </span>
  );
}

/** Mini learning path: the same node style as the real one. */
function PathArt() {
  const node = (x: number, children: ReactNode, tone: "done" | "active" | "locked") => (
    <span
      className="absolute flex h-11 w-11 items-center justify-center rounded-full"
      style={{
        left: x,
        background: tone === "locked" ? "var(--locked)" : "var(--green)",
        color: tone === "locked" ? "var(--locked-icon)" : "#fff",
        boxShadow: `0 4px 0 ${tone === "locked" ? "var(--locked-dark)" : "var(--green-dark)"}`,
      }}
    >
      {children}
    </span>
  );
  return (
    <div className="relative h-[60px] w-[176px]">
      <div className="absolute left-0 top-[8px] h-11 w-11">{node(0, <StarGlyph size={22} />, "done")}</div>
      <div className="absolute left-[66px] top-0 h-11 w-11">
        <span className="absolute -inset-[7px] rounded-full border-[5px] border-locked" />
        {node(0, <StarGlyph size={22} />, "active")}
      </div>
      <div className="absolute left-[132px] top-[8px] h-11 w-11">{node(0, <TrophyGlyph size={22} />, "locked")}</div>
    </div>
  );
}

/** A static preview of a lesson exercise. */
function LessonPreview() {
  return (
    <div className="relative mx-auto w-full max-w-[440px]">
      <div className="rounded-3xl border-2 border-b-4 border-line bg-bg p-6 shadow-[var(--shadow-pop)]">
        <div className="mb-5 flex items-center gap-3">
          <span className="h-4 flex-1 overflow-hidden rounded-full bg-locked">
            <span className="block h-full w-3/5 rounded-full bg-duo-green" />
          </span>
          <span className="flex items-center gap-1 text-[15px] font-extrabold text-duo-red">
            <HeartIcon size={20} /> 5
          </span>
        </div>
        <p className="text-[20px] font-extrabold text-ink-strong">Write this in English</p>
        <div className="mt-4 flex items-start gap-3">
          <Mascot mood="talk" motion="none" size={72} className="shrink-0" />
          <span className="relative mt-2 rounded-2xl border-2 border-line px-4 py-2.5 text-[17px] font-bold text-ink-strong">Ich will Brot.</span>
        </div>
        <div className="mt-5 flex min-h-[52px] flex-wrap gap-2 border-y-2 border-line py-2.5">
          {["I", "want", "bread"].map((w) => (
            <span key={w} className="rounded-xl border-2 border-b-4 border-line px-3 py-1.5 text-[16px] font-bold text-ink-strong">
              {w}
            </span>
          ))}
        </div>
        <div className="mt-5 flex items-center justify-between gap-3 rounded-2xl bg-[var(--correct-bg)] px-4 py-3">
          <span className="text-[17px] font-extrabold text-[var(--correct-text)]">Nicely done!</span>
          <span className="flex items-center gap-1 text-[15px] font-extrabold text-duo-yellow">
            <BoltIcon size={20} /> +10 XP
          </span>
        </div>
      </div>
    </div>
  );
}
