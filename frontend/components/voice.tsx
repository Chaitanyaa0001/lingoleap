"use client";

import { useEffect, useState } from "react";
import { api } from "@/lib/api";
import { RECOGNITION_ERRORS, speak, useSpeechRecognition, useVoiceStatus } from "@/lib/media";
import { errorMessage } from "@/lib/store";
import { cn } from "@/lib/utils";
import { SpeakerIcon } from "./icons";

/** Warns when the browser has no voice for the course language. */
export function VoiceNotice({ lang, language, className }: { lang: string; language: string; className?: string }) {
  const status = useVoiceStatus(lang);
  if (status !== "missing") return null;
  return (
    <p className={cn("rounded-xl bg-bg-soft px-4 py-3 text-[15px] font-semibold text-muted-strong dark:text-ink", className)} role="note">
      No {language} voice is available: this browser has none installed and the server&apos;s voice engine isn&apos;t set up
      (run <code>python -m app.voice_setup</code>), so audio can&apos;t play.
    </p>
  );
}

export function MicIcon({ size = 24 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" aria-hidden>
      <rect x="8" y="2.5" width="8" height="12.5" rx="4" fill="currentColor" />
      <path d="M5 11.5a7 7 0 0 0 14 0M12 18.5V22" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" fill="none" />
    </svg>
  );
}

/** Big microphone button with a pulsing "listening" state. */
export function MicButton({
  listening,
  processing,
  onStart,
  onStop,
  disabled,
  label = "Tap to speak",
}: {
  listening: boolean;
  processing?: boolean;
  onStart: () => void;
  onStop: () => void;
  disabled?: boolean;
  label?: string;
}) {
  return (
    <button
      type="button"
      disabled={disabled || processing}
      onClick={listening ? onStop : onStart}
      aria-pressed={listening}
      aria-label={listening ? "Stop listening" : label}
      className={cn(
        "flex w-full items-center justify-center gap-3 rounded-2xl border-2 border-b-4 px-5 py-5 text-[15px] font-extrabold uppercase tracking-[0.8px] transition-colors active:translate-y-[2px] active:border-b-2 disabled:opacity-50",
        listening
          ? "border-duo-red bg-[var(--wrong-bg)] text-duo-red"
          : "border-line text-duo-blue hover:bg-hover",
      )}
    >
      <span className={cn("relative flex", listening && "animate-pulse")}>
        <MicIcon size={28} />
        {listening && <span className="absolute -right-1 -top-1 h-3 w-3 animate-ping rounded-full bg-duo-red" />}
      </span>
      {processing ? "Checking what you said…" : listening ? "Listening… tap when done" : label}
    </button>
  );
}

/**
 * Stand-alone pronunciation check (Sounds page): say a word, the browser
 * transcribes it, the server compares it with the expected text.
 */
export function PronounceCheck({ text, english, lang }: { text: string; english: string; lang: string }) {
  const rec = useSpeechRecognition(lang);
  const [result, setResult] = useState<{ correct: boolean; score: number | null; note: string | null } | null>(null);
  const [checkError, setCheckError] = useState<string | null>(null);
  const { transcript, listening, processing } = rec;

  useEffect(() => {
    if (!transcript || listening) return;
    let cancelled = false;
    api.pronunciation(text, transcript).then(
      (r) => !cancelled && setResult(r),
      (e) => !cancelled && setCheckError(errorMessage(e)),
    );
    return () => {
      cancelled = true;
    };
  }, [transcript, listening, text]);

  if (!rec.supported) {
    return <p className="text-[15px] font-semibold text-muted-strong dark:text-ink">{RECOGNITION_ERRORS.unsupported}</p>;
  }

  return (
    <div className="space-y-3">
      <div className="flex items-center gap-3">
        <button
          onClick={() => speak(text, lang)}
          aria-label={`Listen to ${text}`}
          className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-duo-blue text-white shadow-[0_3px_0_var(--blue-dark)] active:translate-y-[3px] active:shadow-none"
        >
          <SpeakerIcon size={22} />
        </button>
        <div>
          <p className="text-[22px] font-extrabold text-ink-strong">{text}</p>
          <p className="text-[15px] text-muted-strong dark:text-muted">{english}</p>
        </div>
      </div>
      <MicButton
        listening={listening}
        processing={processing}
        onStart={() => {
          setResult(null);
          setCheckError(null);
          rec.start();
        }}
        onStop={rec.stop}
        label="Say it"
      />
      {(rec.interim || transcript) && (
        <p className="text-[15px] text-muted-strong dark:text-ink">
          We heard: <span className="font-extrabold text-ink-strong">“{rec.interim || transcript}”</span>
        </p>
      )}
      {rec.error && <p className="text-[15px] font-bold text-[var(--wrong-text)]">{RECOGNITION_ERRORS[rec.error]}</p>}
      {checkError && <p className="text-[15px] font-bold text-[var(--wrong-text)]">{checkError}</p>}
      {result && (
        <p className={cn("text-[17px] font-extrabold", result.correct ? "text-[var(--correct-text)]" : "text-[var(--wrong-text)]")}>
          {result.correct ? "Sounds good!" : "Not quite."} {result.score != null && `${result.score}% match.`} {result.note}
        </p>
      )}
      <p className="text-xs font-semibold text-muted">
        {rec.engine === "server"
          ? "Speech is transcribed on the LingoLeap server (Whisper, runs locally). "
          : "Uses your browser's speech recognition. "}
        Approximate practice feedback, not a professional pronunciation score.
      </p>
    </div>
  );
}
