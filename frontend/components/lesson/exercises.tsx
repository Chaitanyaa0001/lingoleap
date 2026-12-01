"use client";

import { useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { RECOGNITION_ERRORS, autoSpeak, playSound, speak, useSpeechRecognition } from "@/lib/media";
import type { Answer, Exercise, MatchPair } from "@/lib/types";
import { cn, createRng, hashString, shuffle } from "@/lib/utils";
import { SpeakerIcon, TurtleIcon } from "../icons";
import { Mascot } from "../Mascot";
import { MicButton, VoiceNotice } from "../voice";

export interface ExerciseProps<K extends Exercise["kind"]> {
  exercise: Extract<Exercise, { kind: K }>;
  value: Answer | null;
  onChange: (v: Answer | null) => void;
  /** Locked while feedback is showing. */
  disabled: boolean;
  ttsLang: string;
  /** Called by exercises that check themselves (matching pairs). */
  onAutoCheck?: (value?: Answer) => void;
  language?: string;
}

/* ------------------------------------------------------------------ */
/* Shared bits                                                         */
/* ------------------------------------------------------------------ */

function useNumberKeys(count: number, onPick: (i: number) => void, disabled: boolean) {
  const cb = useRef(onPick);
  useEffect(() => {
    cb.current = onPick;
  });
  useEffect(() => {
    if (disabled) return;
    const onKey = (e: KeyboardEvent) => {
      if ((e.target as HTMLElement)?.tagName === "TEXTAREA" || (e.target as HTMLElement)?.tagName === "INPUT") return;
      const n = Number(e.key);
      if (n >= 1 && n <= count) cb.current(n - 1);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [count, disabled]);
}

function KeyBadge({ n, selected }: { n: number; selected: boolean }) {
  return (
    <span
      className={cn(
        "hidden h-[30px] w-[30px] shrink-0 items-center justify-center rounded-lg border-2 text-[15px] font-extrabold sm:flex",
        selected ? "border-[var(--select-border)] text-[var(--select-text)]" : "border-line text-muted",
      )}
    >
      {n}
    </span>
  );
}

const choiceBase =
  "rounded-2xl border-2 border-b-4 transition-[background-color,border-color,transform] duration-100 active:translate-y-[2px] active:border-b-2 disabled:active:translate-y-0 disabled:active:border-b-4";
const choiceIdle = "border-line bg-bg text-ink-strong hover:bg-hover";
const choiceSelected = "border-[var(--select-border)] bg-[var(--select-bg)] text-[var(--select-text)]";

export function SpeakButton({ text, lang, size = "lg", slow }: { text: string; lang: string; size?: "sm" | "lg"; slow?: boolean }) {
  const big = size === "lg";
  return (
    <button
      type="button"
      onClick={() => speak(text, lang, slow)}
      aria-label={slow ? "Play slowly" : "Play audio"}
      className={cn(
        "flex shrink-0 items-center justify-center bg-duo-blue text-white shadow-[0_4px_0_var(--blue-dark)] transition-transform active:translate-y-[4px] active:shadow-none hover:brightness-105",
        big ? "h-[100px] w-[100px] rounded-3xl sm:h-[120px] sm:w-[120px]" : "h-10 w-10 rounded-xl",
        slow && big && "h-[72px] w-[72px] rounded-2xl sm:h-[80px] sm:w-[80px]",
      )}
    >
      {slow ? <TurtleIcon size={big ? 36 : 20} /> : <SpeakerIcon size={big ? 48 : 22} />}
    </button>
  );
}

/** Mascot with a speech bubble, used for translation prompts. */
function CharacterBubble({ children }: { children: ReactNode }) {
  return (
    <div className="flex items-end gap-2">
      <Mascot mood="talk" size={110} className="-mb-1 shrink-0" />
      <div className="relative mb-8 rounded-2xl border-2 border-line px-4 py-3">
        <span className="absolute -left-[9px] bottom-4 h-4 w-4 rotate-45 border-b-2 border-l-2 border-line bg-bg" />
        <div className="relative text-[17px] text-ink-strong">{children}</div>
      </div>
    </div>
  );
}

/** Sentence where each word can be tapped to hear it. */
function TappableSentence({ text, lang, speakable }: { text: string; lang: string; speakable: boolean }) {
  return (
    <span className="flex flex-wrap items-center gap-x-1.5 gap-y-1">
      {speakable && <SpeakButton text={text} lang={lang} size="sm" />}
      {text.split(" ").map((w, i) => (
        <button
          key={i}
          type="button"
          disabled={!speakable}
          onClick={() => speak(w.replace(/[.,!?¿¡]/g, ""), lang)}
          className={cn("border-b-2 border-dashed border-transparent", speakable && "border-line hover:border-muted")}
        >
          {w}
        </button>
      ))}
    </span>
  );
}

/* ------------------------------------------------------------------ */
/* Select (picture cards)                                              */
/* ------------------------------------------------------------------ */

export function SelectExercise({ exercise, value, onChange, disabled, ttsLang }: ExerciseProps<"select">) {
  const pick = (i: number) => {
    if (disabled) return;
    onChange(i);
    playSound("tap");
    speak(exercise.options[i].label, ttsLang);
  };
  useNumberKeys(exercise.options.length, pick, disabled);
  return (
    <div className="grid grid-cols-1 gap-2 min-[480px]:grid-cols-3 min-[480px]:gap-3">
      {exercise.options.map((o, i) => {
        const selected = value === i;
        return (
          <button
            key={o.label}
            disabled={disabled}
            onClick={() => pick(i)}
            className={cn(
              choiceBase,
              selected ? choiceSelected : choiceIdle,
              "flex items-center gap-4 p-3 min-[480px]:aspect-[4/5] min-[480px]:flex-col min-[480px]:justify-between min-[480px]:p-4",
            )}
          >
            <span className="text-[44px] leading-none min-[480px]:mt-4 min-[480px]:text-[72px]">{o.emoji}</span>
            <span className="flex flex-1 items-center justify-between gap-2 text-[17px] font-bold min-[480px]:w-full min-[480px]:flex-none">
              <span>{o.label}</span>
              <KeyBadge n={i + 1} selected={selected} />
            </span>
          </button>
        );
      })}
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Assist (select the meaning)                                         */
/* ------------------------------------------------------------------ */

export function AssistExercise({ exercise, value, onChange, disabled, ttsLang }: ExerciseProps<"assist">) {
  const pick = (i: number) => {
    if (disabled) return;
    onChange(i);
    playSound("tap");
  };
  useNumberKeys(exercise.options.length, pick, disabled);
  useEffect(() => {
    autoSpeak(exercise.prompt, ttsLang);
  }, [exercise.prompt, ttsLang]);
  return (
    <div>
      <div className="mb-8 flex items-center gap-4">
        <SpeakButton text={exercise.prompt} lang={ttsLang} size="sm" />
        <span className="text-[28px] font-extrabold text-ink-strong">{exercise.prompt}</span>
      </div>
      <div className="flex flex-col gap-3">
        {exercise.options.map((o, i) => {
          const selected = value === i;
          return (
            <button
              key={o}
              disabled={disabled}
              onClick={() => pick(i)}
              className={cn(choiceBase, selected ? choiceSelected : choiceIdle, "flex items-center gap-4 p-4 text-left text-[17px] font-bold")}
            >
              <KeyBadge n={i + 1} selected={selected} />
              <span className="flex-1 text-center sm:text-left">{o}</span>
            </button>
          );
        })}
      </div>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Word bank (translate + listen)                                      */
/* ------------------------------------------------------------------ */

function WordBank({
  bank,
  value,
  onChange,
  disabled,
  speakLang,
}: {
  bank: string[];
  value: Answer | null;
  onChange: (v: Answer | null) => void;
  disabled: boolean;
  speakLang?: string;
}) {
  // Selected tiles are stored as bank indices encoded in strings: "3:word".
  const selected = (Array.isArray(value) ? value : []) as string[];
  const used = new Set(selected.map((t) => Number(t.split(":")[0])));

  const add = (i: number) => {
    if (disabled || used.has(i)) return;
    playSound("tap");
    if (speakLang) speak(bank[i], speakLang);
    onChange([...selected, `${i}:${bank[i]}`]);
  };
  const remove = (idx: number) => {
    if (disabled) return;
    const next = selected.filter((_, j) => j !== idx);
    onChange(next.length ? next : null);
  };

  const tile =
    "rounded-xl border-2 border-b-4 border-line bg-bg px-3.5 py-2 text-[17px] font-semibold text-ink-strong transition-transform active:translate-y-[2px] active:border-b-2 hover:bg-hover";

  return (
    <div>
      {/* Answer lines */}
      <div
        className="relative mb-8 min-h-[124px] border-y-2 border-line py-2"
        style={{ backgroundImage: "linear-gradient(transparent 58px, var(--border) 58px, var(--border) 60px, transparent 60px)" }}
      >
        <div className="flex flex-wrap gap-x-1.5 gap-y-[10px]">
          {selected.map((t, j) => (
            <button key={t} disabled={disabled} onClick={() => remove(j)} className={cn(tile, "animate-tile-pop")}>
              {t.slice(t.indexOf(":") + 1)}
            </button>
          ))}
        </div>
      </div>
      {/* Bank */}
      <div className="flex flex-wrap justify-center gap-2">
        {bank.map((w, i) =>
          used.has(i) ? (
            <span key={i} className="rounded-xl bg-locked px-3.5 py-2 text-[17px] text-transparent" aria-hidden>
              {w}
            </span>
          ) : (
            <button key={i} disabled={disabled} onClick={() => add(i)} className={tile}>
              {w}
            </button>
          ),
        )}
      </div>
    </div>
  );
}

/** Strip the "index:" prefixes stored by WordBank before checking. */
export function bankWords(v: Answer | null): string[] {
  return Array.isArray(v) ? (v as string[]).map((t) => t.slice(t.indexOf(":") + 1)) : [];
}

export function TranslateExercise({ exercise, value, onChange, disabled, ttsLang }: ExerciseProps<"translate">) {
  const sourceIsTarget = exercise.answerLang === "english";
  useEffect(() => {
    if (sourceIsTarget) autoSpeak(exercise.source, ttsLang);
  }, [exercise.source, sourceIsTarget, ttsLang]);
  return (
    <div>
      <CharacterBubble>
        <TappableSentence text={exercise.source} lang={ttsLang} speakable={sourceIsTarget} />
      </CharacterBubble>
      <WordBank
        bank={exercise.bank}
        value={value}
        onChange={onChange}
        disabled={disabled}
        speakLang={sourceIsTarget ? undefined : ttsLang}
      />
    </div>
  );
}

export function ListenExercise({ exercise, value, onChange, disabled, ttsLang, language }: ExerciseProps<"listen">) {
  // The whole point is listening, so play once on appear even if sound effects are off.
  useEffect(() => {
    const t = setTimeout(() => void speak(exercise.audio, ttsLang), 250);
    return () => clearTimeout(t);
  }, [exercise.audio, ttsLang]);
  return (
    <div>
      <div className="mb-8 flex items-end justify-center gap-4">
        <SpeakButton text={exercise.audio} lang={ttsLang} />
        <SpeakButton text={exercise.audio} lang={ttsLang} slow />
      </div>
      <VoiceNotice lang={ttsLang} language={language ?? "this language"} className="mb-4" />
      <WordBank bank={exercise.bank} value={value} onChange={onChange} disabled={disabled} speakLang={ttsLang} />
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Match pairs                                                         */
/* ------------------------------------------------------------------ */

export function MatchExercise({ exercise, disabled, ttsLang, onAutoCheck, onChange }: ExerciseProps<"match">) {
  const rng = useMemo(() => createRng(hashString(exercise.id)), [exercise.id]);
  const left = useMemo(() => shuffle(exercise.pairs.map((p) => p.target), rng), [exercise.pairs, rng]);
  const right = useMemo(() => shuffle(exercise.pairs.map((p) => p.english), rng), [exercise.pairs, rng]);
  const [selL, setSelL] = useState<string | null>(null);
  const [selR, setSelR] = useState<string | null>(null);
  const [matched, setMatched] = useState<string[]>([]);
  const [flash, setFlash] = useState<{ ids: string[]; ok: boolean } | null>(null);

  const tryMatch = (l: string | null, r: string | null) => {
    if (!l || !r) return;
    const ok = exercise.pairs.some((p) => p.target === l && p.english === r);
    setFlash({ ids: [`L${l}`, `R${r}`], ok });
    setTimeout(() => setFlash(null), 600);
    setSelL(null);
    setSelR(null);
    if (ok) {
      playSound("match");
      const next = [...matched, l];
      setMatched(next);
      if (next.length === exercise.pairs.length) {
        // Report exactly which pairs were matched; the server verifies them.
        const pairs: MatchPair[] = next.map((t) => exercise.pairs.find((p) => p.target === t)!);
        onChange(pairs);
        setTimeout(() => onAutoCheck?.(pairs), 450);
      }
    } else {
      playSound("wrong");
    }
  };

  const items = [...left.map((t) => ({ id: `L${t}`, text: t, side: "L" as const })), ...right.map((t) => ({ id: `R${t}`, text: t, side: "R" as const }))];
  const pickByKey = (i: number) => {
    const it = items[i];
    if (it) clickItem(it.side, it.text);
  };
  useNumberKeys(Math.min(9, items.length), pickByKey, disabled);

  function clickItem(side: "L" | "R", text: string) {
    if (disabled) return;
    const isMatched = side === "L" ? matched.includes(text) : exercise.pairs.some((p) => p.english === text && matched.includes(p.target));
    if (isMatched) return;
    playSound("tap");
    if (side === "L") {
      speak(text, ttsLang);
      const next = selL === text ? null : text;
      setSelL(next);
      tryMatch(next, selR);
    } else {
      const next = selR === text ? null : text;
      setSelR(next);
      tryMatch(selL, next);
    }
  }

  const render = (side: "L" | "R", list: string[], offset: number) =>
    list.map((text, i) => {
      const id = `${side}${text}`;
      const done = side === "L" ? matched.includes(text) : exercise.pairs.some((p) => p.english === text && matched.includes(p.target));
      const selected = side === "L" ? selL === text : selR === text;
      const flashing = flash?.ids.includes(id);
      return (
        <button
          key={id}
          disabled={disabled || done}
          onClick={() => clickItem(side, text)}
          className={cn(
            choiceBase,
            "flex min-h-[60px] items-center gap-3 px-3 py-3 text-left text-[17px] font-semibold",
            done && !flashing ? "border-line bg-bg text-locked-icon opacity-60" : selected ? choiceSelected : choiceIdle,
            flashing && (flash!.ok ? "animate-match-correct" : "animate-match-wrong animate-shake"),
          )}
        >
          <KeyBadge n={offset + i + 1} selected={selected} />
          <span className="flex-1 text-center">{text}</span>
        </button>
      );
    });

  return (
    <div className="grid grid-cols-2 gap-3 sm:gap-6">
      <div className="flex flex-col gap-3">{render("L", left, 0)}</div>
      <div className="flex flex-col gap-3">{render("R", right, left.length)}</div>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Fill in the blank                                                   */
/* ------------------------------------------------------------------ */

export function FillExercise({ exercise, value, onChange, disabled, ttsLang }: ExerciseProps<"fill">) {
  const pick = (i: number) => {
    if (disabled) return;
    const w = exercise.options[i];
    playSound("tap");
    speak(w, ttsLang);
    onChange(value === w ? null : w);
  };
  useNumberKeys(exercise.options.length, pick, disabled);
  const chosen = typeof value === "string" ? value : null;
  const attachAfter = /^[.,!?]/.test(exercise.after);
  return (
    <div>
      <CharacterBubble>
        <span className="text-muted-strong dark:text-muted">{exercise.translation}</span>
      </CharacterBubble>
      <div className="mb-10 mt-2 flex flex-wrap items-end gap-x-2 gap-y-3 text-[22px] font-bold text-ink-strong">
        {exercise.before && <span>{exercise.before}</span>}
        <span className="inline-flex items-end">
          <button
            disabled={disabled || !chosen}
            onClick={() => onChange(null)}
            className={cn(
              "min-w-[90px] border-b-2 px-2 pb-1 text-center",
              chosen ? "border-[var(--select-border)] text-[var(--select-text)] animate-tile-pop" : "border-ink-strong text-transparent",
            )}
          >
            {chosen ?? "____"}
          </button>
          {attachAfter && <span>{exercise.after}</span>}
        </span>
        {!attachAfter && exercise.after && <span>{exercise.after}</span>}
      </div>
      <div className="flex flex-wrap justify-center gap-3">
        {exercise.options.map((o, i) => {
          const selected = chosen === o;
          return (
            <button
              key={o}
              disabled={disabled}
              onClick={() => pick(i)}
              className={cn(choiceBase, selected ? choiceSelected : choiceIdle, "flex items-center gap-3 px-4 py-3 text-[17px] font-semibold")}
            >
              <KeyBadge n={i + 1} selected={selected} />
              {o}
            </button>
          );
        })}
      </div>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Free typing                                                         */
/* ------------------------------------------------------------------ */

export function TypeExercise({ exercise, value, onChange, disabled, onAutoCheck }: ExerciseProps<"type">) {
  const ref = useRef<HTMLTextAreaElement>(null);
  useEffect(() => {
    ref.current?.focus();
  }, [exercise.id]);
  return (
    <div>
      <CharacterBubble>{exercise.source}</CharacterBubble>
      <textarea
        ref={ref}
        value={typeof value === "string" ? value : ""}
        disabled={disabled}
        onChange={(e) => onChange(e.target.value.trim() ? e.target.value : null)}
        onKeyDown={(e) => {
          if (e.key === "Enter") {
            e.preventDefault();
            if (!disabled && typeof value === "string" && value.trim()) onAutoCheck?.();
          }
        }}
        placeholder="Type your answer"
        rows={4}
        autoCapitalize="off"
        autoCorrect="off"
        spellCheck={false}
        className="w-full resize-none rounded-2xl border-2 border-line bg-bg-soft p-4 text-[19px] text-ink-strong outline-none placeholder:text-muted focus:border-[var(--select-border)]"
      />
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Speak (pronunciation, browser speech recognition)                   */
/* ------------------------------------------------------------------ */

export function SpeakExercise({ exercise, value, onChange, disabled, ttsLang }: ExerciseProps<"speak">) {
  const rec = useSpeechRecognition(ttsLang);
  const [typing, setTyping] = useState(false);
  const { transcript, setTranscript, abort } = rec;

  // Recognized speech becomes the answer.
  useEffect(() => {
    if (transcript) onChange(transcript);
  }, [transcript, onChange]);

  // Stop the microphone as soon as the answer is being checked.
  useEffect(() => {
    if (disabled) abort();
  }, [disabled, abort]);

  const fallback = !rec.supported || rec.error === "denied" || rec.error === "no-mic" || rec.error === "unsupported" || rec.error === "network" || rec.error === "busy";
  const speechText = rec.interim || transcript;

  return (
    <div>
      <div className="mb-8 flex items-center gap-4 rounded-2xl border-2 border-line p-4">
        <SpeakButton text={exercise.text} lang={ttsLang} size="sm" />
        <div>
          <p className="text-[22px] font-extrabold text-ink-strong">{exercise.text}</p>
          <p className="text-[15px] text-muted-strong dark:text-muted">{exercise.translation}</p>
        </div>
      </div>

      {typing || (fallback && !rec.listening) ? (
        <div>
          {rec.error && <p className="mb-3 text-[15px] font-bold text-[var(--wrong-text)]">{RECOGNITION_ERRORS[rec.error]}</p>}
          {!rec.supported && <p className="mb-3 text-[15px] font-bold text-muted-strong">{RECOGNITION_ERRORS.unsupported}</p>}
          <textarea
            value={typeof value === "string" ? value : ""}
            disabled={disabled}
            onChange={(e) => onChange(e.target.value.trim() ? e.target.value : null)}
            placeholder="Type the sentence instead"
            rows={3}
            className="w-full resize-none rounded-2xl border-2 border-line bg-bg-soft p-4 text-[19px] text-ink-strong outline-none placeholder:text-muted focus:border-[var(--select-border)]"
          />
          {rec.supported && !fallback && (
            <button onClick={() => setTyping(false)} className="mt-2 text-[15px] font-extrabold uppercase tracking-[0.8px] text-duo-blue">
              Use microphone
            </button>
          )}
        </div>
      ) : (
        <div className="space-y-3">
          <MicButton
            listening={rec.listening}
            processing={rec.processing}
            disabled={disabled}
            onStart={() => {
              setTranscript("");
              onChange(null);
              rec.start();
            }}
            onStop={rec.stop}
          />
          {speechText && (
            <p className="text-center text-[17px] text-muted-strong dark:text-ink">
              We heard: <span className="font-extrabold text-ink-strong">“{speechText}”</span>
            </p>
          )}
          {rec.error && <p className="text-center text-[15px] font-bold text-[var(--wrong-text)]">{RECOGNITION_ERRORS[rec.error]}</p>}
          <button
            disabled={disabled}
            onClick={() => {
              rec.abort();
              setTyping(true);
            }}
            className="mx-auto block text-[15px] font-extrabold uppercase tracking-[0.8px] text-duo-blue"
          >
            Type instead
          </button>
        </div>
      )}
      <p className="mt-6 text-center text-xs font-semibold text-muted">
        Speech recognition gives approximate feedback, not a professional pronunciation score. Misses never cost hearts.
      </p>
    </div>
  );
}
