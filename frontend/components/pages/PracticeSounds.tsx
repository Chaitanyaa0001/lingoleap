"use client";

import Link from "next/link";
import { useState } from "react";
import { canRecognize, speak } from "@/lib/media";
import { learnedUnits, useAppState, useCourse } from "@/lib/store";
import type { CourseDef, SoundDef } from "@/lib/types";
import { cn } from "@/lib/utils";
import { ChevronRightIcon, ClockIcon, DumbbellGlyph, HeartIcon, SpeakerIcon, TargetIcon } from "../icons";
import { Mascot } from "../Mascot";
import { ButtonLink } from "../ui/Button";
import { Card, useMounted } from "../ui/primitives";
import { MicIcon, PronounceCheck, VoiceNotice } from "../voice";

/* ------------------------------------------------------------------ */
/* Practice hub                                                        */
/* ------------------------------------------------------------------ */

export function Practice() {
  const s = useAppState();
  const course = useCourse();
  const mounted = useMounted();
  const units = learnedUnits(s, course);
  const words = units.flatMap((u) => u.vocab);
  const mistakes = s.mistakes.filter((m) => m.courseId === s.activeCourse);
  const [tab, setTab] = useState<"words" | "mistakes">("words");

  return (
    <div className="space-y-6">
      <div className="flex items-center gap-5 rounded-2xl bg-duo-blue p-6 text-white">
        <div className="flex-1">
          <p className="text-[15px] font-extrabold uppercase tracking-[0.8px] text-white/80">Practice hub</p>
          <h1 className="mt-1 text-[26px] font-extrabold leading-tight">Keep your {course.language} sharp</h1>
          <p className="mt-2 text-white/90">Practice never costs hearts, and earns one back each session.</p>
          <ButtonLink href="/lesson/practice" variant="white" className="mt-5 text-duo-blue!">
            Start practice +10 XP
          </ButtonLink>
        </div>
        <Mascot mood="cheer" size={130} className="hidden shrink-0 sm:block" />
      </div>

      <div className="grid gap-4 sm:grid-cols-2">
        <Link
          href="/lesson/challenge"
          className="flex items-center gap-4 rounded-2xl border-2 border-b-4 border-duo-yellow bg-[color-mix(in_srgb,var(--yellow)_12%,transparent)] p-5 transition-colors hover:brightness-105 active:translate-y-[2px] active:border-b-2 sm:col-span-2"
        >
          <span className="flex h-14 w-14 items-center justify-center rounded-2xl bg-duo-yellow text-white">
            <ClockIcon size={32} />
          </span>
          <div className="flex-1">
            <p className="text-[17px] font-extrabold text-ink-strong">Timed challenge</p>
            <p className="text-[15px] text-muted-strong dark:text-ink">10 exercises in 90 seconds. Beat the clock for +20 XP. No hearts lost.</p>
          </div>
          <ChevronRightIcon size={20} className="text-muted" />
        </Link>
        <Link
          href="/lesson/practice"
          className="flex items-center gap-4 rounded-2xl border-2 border-b-4 border-line p-5 transition-colors hover:bg-hover active:translate-y-[2px] active:border-b-2"
        >
          <span className="flex h-14 w-14 items-center justify-center rounded-2xl bg-duo-purple text-white">
            <DumbbellGlyph size={32} />
          </span>
          <div className="flex-1">
            <p className="text-[17px] font-extrabold text-ink-strong">Quick review</p>
            <p className="text-[15px] text-muted-strong dark:text-ink">Mixed exercises from {units.length} unit{units.length > 1 ? "s" : ""}</p>
          </div>
          <ChevronRightIcon size={20} className="text-muted" />
        </Link>
        <Link
          href="/lesson/practice"
          className="flex items-center gap-4 rounded-2xl border-2 border-b-4 border-line p-5 transition-colors hover:bg-hover active:translate-y-[2px] active:border-b-2"
        >
          <span className="flex h-14 w-14 items-center justify-center rounded-2xl bg-bg-soft">
            <HeartIcon size={34} />
          </span>
          <div className="flex-1">
            <p className="text-[17px] font-extrabold text-ink-strong">Earn hearts</p>
            <p className="text-[15px] text-muted-strong dark:text-ink">
              {s.hearts >= s.maxHearts ? "Your hearts are full" : `${s.hearts} / ${s.maxHearts} hearts`}
            </p>
          </div>
          <ChevronRightIcon size={20} className="text-muted" />
        </Link>
        {mounted && canRecognize() ? (
          <Link
            href="/lesson/pronunciation"
            className="flex items-center gap-4 rounded-2xl border-2 border-b-4 border-line p-5 transition-colors hover:bg-hover active:translate-y-[2px] active:border-b-2 sm:col-span-2"
          >
            <span className="flex h-14 w-14 items-center justify-center rounded-2xl bg-duo-red text-white">
              <MicIcon size={30} />
            </span>
            <div className="flex-1">
              <p className="text-[17px] font-extrabold text-ink-strong">Pronunciation practice</p>
              <p className="text-[15px] text-muted-strong dark:text-ink">Speak sentences out loud. Uses your microphone (approximate feedback).</p>
            </div>
            <ChevronRightIcon size={20} className="text-muted" />
          </Link>
        ) : (
          mounted && (
            <div className="flex items-center gap-4 rounded-2xl border-2 border-dashed border-line p-5 sm:col-span-2">
              <span className="flex h-14 w-14 items-center justify-center rounded-2xl bg-locked text-locked-icon">
                <MicIcon size={30} />
              </span>
              <p className="flex-1 text-[15px] text-muted-strong dark:text-ink">
                Pronunciation practice needs speech recognition, which isn&apos;t available in this browser. Install the server&apos;s free speech model (<code>python -m app.voice_setup</code>) to use it in any browser.
              </p>
            </div>
          )
        )}
      </div>
      <VoiceNotice lang={course.ttsLang} language={course.language} />

      <Card className="p-0">
        <div className="flex border-b-2 border-line">
          {(["words", "mistakes"] as const).map((t) => (
            <button
              key={t}
              onClick={() => setTab(t)}
              className={cn(
                "flex-1 border-b-2 py-4 text-[15px] font-extrabold uppercase tracking-[0.8px] transition-colors -mb-[2px]",
                tab === t ? "border-duo-blue text-duo-blue" : "border-transparent text-muted hover:text-muted-strong",
              )}
            >
              {t === "words" ? `Words (${words.length})` : `Mistakes (${mistakes.length})`}
            </button>
          ))}
        </div>
        {tab === "words" ? (
          <ul className="divide-y-2 divide-line">
            {words.map((w) => (
              <li key={w.target} className="flex items-center gap-4 px-5 py-3">
                <span className="text-[28px]">{w.emoji}</span>
                <div className="flex-1">
                  <p className="text-[17px] font-extrabold text-ink-strong">{w.target}</p>
                  <p className="text-[15px] text-muted-strong dark:text-muted">{w.english}</p>
                </div>
                <button
                  onClick={() => speak(w.target, course.ttsLang)}
                  aria-label={`Listen to ${w.target}`}
                  className="rounded-xl p-2 text-duo-blue transition-colors hover:bg-hover"
                >
                  <SpeakerIcon size={24} />
                </button>
              </li>
            ))}
          </ul>
        ) : mistakes.length ? (
          <ul className="divide-y-2 divide-line">
            {mistakes.map((m, i) => (
              <li key={i} className="flex items-start gap-4 px-5 py-4">
                <TargetIcon size={28} className="mt-0.5 shrink-0" />
                <div>
                  <p className="font-extrabold text-ink-strong">{m.prompt}</p>
                  <p className="text-[15px] text-[var(--correct-text)]">{m.solution}</p>
                </div>
              </li>
            ))}
          </ul>
        ) : (
          <div className="flex flex-col items-center gap-2 p-10 text-center">
            <Mascot mood="happy" size={90} />
            <p className="text-[17px] font-extrabold text-ink-strong">No mistakes yet!</p>
            <p className="text-muted-strong dark:text-ink">Mistakes you make in lessons will show up here.</p>
          </div>
        )}
      </Card>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Sounds                                                              */
/* ------------------------------------------------------------------ */

/**
 * Speech recognition is reliable on short sentences but often mishears a
 * single isolated word, so practise a course sentence that uses the sound:
 * one containing the example word, else the sound itself, else the word.
 */
function practicePhrase(course: CourseDef, snd: SoundDef): { text: string; english: string } {
  const sentences = course.units.flatMap((u) => u.sentences);
  const has = (t: string, part: string) => t.toLocaleLowerCase().includes(part.toLocaleLowerCase());
  const pick = sentences.find((x) => has(x.target, snd.example)) ?? sentences.find((x) => has(x.target, snd.symbol));
  return pick ? { text: pick.target, english: pick.english } : { text: snd.example, english: snd.english };
}

export function Sounds() {
  const s = useAppState();
  const course = useCourse(s.activeCourse);
  const [last, setLast] = useState<string | null>(null);
  const selected = course.sounds.find((x) => x.symbol === last);
  return (
    <div>
      <div className="mb-8 text-center">
        <h1 className="text-[28px] font-extrabold text-ink-strong">Let&apos;s learn {course.language} sounds!</h1>
        <p className="mt-2 text-[17px] text-muted-strong dark:text-ink">Get your ears and mouth used to these new sounds.</p>
        <ButtonLink href="/lesson/practice" variant="secondary" className="mt-5 w-full max-w-[340px]">
          Learn the sounds
        </ButtonLink>
      </div>
      <VoiceNotice lang={course.ttsLang} language={course.language} className="mb-6" />
      <Card className="mb-6">
        <h2 className="mb-3 text-[19px] font-extrabold text-ink-strong">Say it yourself</h2>
        {selected ? (
          <PronounceCheck key={selected.symbol} {...practicePhrase(course, selected)} lang={course.ttsLang} />
        ) : (
          <p className="text-[15px] text-muted-strong dark:text-ink">Tap a sound below to hear it, then say a sentence that uses it.</p>
        )}
      </Card>
      <div className="grid grid-cols-3 gap-3 sm:grid-cols-4">
        {course.sounds.map((snd) => (
          <button
            key={snd.symbol}
            onClick={() => {
              setLast(snd.symbol);
              speak(`${snd.symbol}. ${snd.example}`, course.ttsLang);
            }}
            className={cn(
              "flex flex-col items-center gap-1 rounded-2xl border-2 border-b-4 px-2 py-4 transition-colors active:translate-y-[2px] active:border-b-2",
              last === snd.symbol ? "border-[var(--select-border)] bg-[var(--select-bg)]" : "border-line hover:bg-hover",
            )}
          >
            <span className="text-[28px] font-black text-ink-strong">{snd.symbol}</span>
            <span className="text-[15px] font-bold text-muted-strong dark:text-ink">{snd.example}</span>
            <span className="text-xs font-bold text-muted">{snd.english}</span>
            <span className="mt-2 h-2 w-full max-w-[80px] overflow-hidden rounded-full bg-locked">
              <span className={cn("block h-full rounded-full bg-duo-yellow transition-[width] duration-500", last === snd.symbol ? "w-full" : "w-0")} />
            </span>
          </button>
        ))}
      </div>
    </div>
  );
}
