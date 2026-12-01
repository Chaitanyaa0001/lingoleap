"use client";

import { useCallback, useEffect, useRef, useState, useSyncExternalStore } from "react";
import { api, ApiError, ttsUrl } from "./api";
import { getState, getVoiceCaps, useStore } from "./store";

/* ------------------------------------------------------------------ */
/* Sound effects (synthesized, no assets needed)                       */
/* ------------------------------------------------------------------ */

let ctx: AudioContext | null = null;

function audio(): AudioContext | null {
  if (typeof window === "undefined") return null;
  if (!ctx) {
    const Ctor = window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!Ctor) return null;
    ctx = new Ctor();
  }
  if (ctx.state === "suspended") void ctx.resume();
  return ctx;
}

function tone(freq: number, start: number, duration: number, type: OscillatorType = "sine", gain = 0.18) {
  const a = audio();
  if (!a) return;
  const osc = a.createOscillator();
  const g = a.createGain();
  osc.type = type;
  osc.frequency.value = freq;
  const t = a.currentTime + start;
  g.gain.setValueAtTime(0, t);
  g.gain.linearRampToValueAtTime(gain, t + 0.015);
  g.gain.exponentialRampToValueAtTime(0.0001, t + duration);
  osc.connect(g).connect(a.destination);
  osc.start(t);
  osc.stop(t + duration + 0.05);
}

export type SoundName = "correct" | "wrong" | "complete" | "tap" | "match" | "chest";

/** Sound effects respect the "Sound effects" setting. */
export function playSound(name: SoundName) {
  if (getState()?.settings.sound === false) return;
  switch (name) {
    case "correct":
      tone(784, 0, 0.12, "triangle");
      tone(1175, 0.09, 0.22, "triangle");
      break;
    case "wrong":
      tone(220, 0, 0.18, "square", 0.08);
      tone(196, 0.12, 0.25, "square", 0.08);
      break;
    case "complete":
      [523, 659, 784, 1047].forEach((f, i) => tone(f, i * 0.11, 0.3, "triangle"));
      break;
    case "tap":
      tone(660, 0, 0.05, "sine", 0.08);
      break;
    case "match":
      tone(880, 0, 0.1, "triangle", 0.12);
      break;
    case "chest":
      [659, 880, 1319].forEach((f, i) => tone(f, i * 0.08, 0.25, "triangle"));
      break;
  }
}

/* ------------------------------------------------------------------ */
/* Text to speech                                                      */
/*                                                                     */
/* 1. A browser voice for the language (Web Speech API), if one exists */
/* 2. Otherwise the server's free local engine (Piper / espeak-ng),    */
/*    played as audio. Brave/Chromium on Linux ship with no voices, so */
/*    this is what makes audio work there.                             */
/* ------------------------------------------------------------------ */

export function canSpeak(): boolean {
  return typeof window !== "undefined" && "speechSynthesis" in window && typeof SpeechSynthesisUtterance !== "undefined";
}

let voices: SpeechSynthesisVoice[] = [];
let voicesVersion = 0;
const voiceListeners = new Set<() => void>();
let voicesReady: Promise<void> | null = null;

function loadVoices() {
  voices = window.speechSynthesis.getVoices();
  voicesVersion++;
  voiceListeners.forEach((l) => l());
}

if (canSpeak()) {
  loadVoices();
  // Most browsers populate voices asynchronously.
  window.speechSynthesis.addEventListener?.("voiceschanged", loadVoices);
}

function ensureVoices(): Promise<void> {
  if (!canSpeak() || voices.length) return Promise.resolve();
  voicesReady ??= new Promise<void>((resolve) => {
    const done = () => {
      loadVoices();
      resolve();
    };
    window.speechSynthesis.addEventListener?.("voiceschanged", done, { once: true });
    setTimeout(done, 1200); // some engines never fire the event (or have no voices at all)
  });
  return voicesReady;
}

const norm = (l: string) => l.toLowerCase().replace("_", "-");
const base = (l: string) => norm(l).split("-")[0];

/**
 * Best browser voice for a BCP-47 tag: exact region (es-ES) → same language
 * (es-MX) → null. Never an English voice for target-language text.
 */
export function pickVoice(lang: string, list: SpeechSynthesisVoice[] = voices): SpeechSynthesisVoice | null {
  const want = norm(lang);
  const exact = list.filter((v) => norm(v.lang) === want);
  const same = list.filter((v) => base(v.lang) === base(want));
  const best = (vs: SpeechSynthesisVoice[]) => vs.find((v) => v.default) ?? vs.find((v) => v.localService) ?? vs[0];
  return (exact.length ? best(exact) : same.length ? best(same) : null) ?? null;
}

function serverTts(lang: string): boolean {
  return !!getVoiceCaps()?.tts[base(lang)];
}

/** "ok" (some engine can speak it), "missing", or "loading". */
export function useVoiceStatus(lang: string): "ok" | "missing" | "loading" {
  const caps = useStore().voice;
  const version = useSyncExternalStore(
    (cb) => {
      voiceListeners.add(cb);
      return () => voiceListeners.delete(cb);
    },
    () => voicesVersion,
    () => -1,
  );
  if (version === -1) return "loading";
  if (canSpeak() && pickVoice(lang)) return "ok";
  if (!caps) return "loading";
  return caps.tts[base(lang)] ? "ok" : "missing";
}

let speakSeq = 0;
let audioEl: HTMLAudioElement | null = null;

/** Speak text in the given language. A new call interrupts the previous one. */
export async function speak(text: string, lang: string, slow = false): Promise<void> {
  if (typeof window === "undefined" || !text) return;
  const id = ++speakSeq;
  stopAudio();
  await ensureVoices();
  if (id !== speakSeq) return; // superseded while waiting for voices
  const voice = canSpeak() ? pickVoice(lang) : null;

  if (!voice && serverTts(lang)) {
    audioEl = new Audio(ttsUrl(text, lang, slow));
    audioEl.play().catch(() => {
      /* autoplay blocked or server unavailable: the speaker button can replay */
    });
    return;
  }
  if (!canSpeak()) return;
  const synth = window.speechSynthesis;
  synth.cancel();
  const u = new SpeechSynthesisUtterance(text);
  u.lang = lang; // lets the engine pick a matching voice even if we found none
  if (voice) u.voice = voice;
  u.rate = slow ? 0.55 : 0.95;
  synth.speak(u);
}

/** Auto-play (e.g. when an exercise appears) only if sound is enabled. Taps always play. */
export function autoSpeak(text: string, lang: string) {
  if (getState()?.settings.sound === false) return;
  void speak(text, lang);
}

function stopAudio() {
  if (audioEl) {
    audioEl.pause();
    audioEl.src = "";
    audioEl = null;
  }
}

export function stopSpeaking() {
  speakSeq++;
  stopAudio();
  if (canSpeak()) window.speechSynthesis.cancel();
}

/* ------------------------------------------------------------------ */
/* Speech recognition                                                  */
/*                                                                     */
/* 1. Server (Whisper, local + free): record with MediaRecorder, works */
/*    in Brave and Firefox, audio never leaves your own server.        */
/* 2. Otherwise the browser's SpeechRecognition (Chrome/Edge).         */
/* ------------------------------------------------------------------ */

interface RecognitionAlternative {
  transcript: string;
}
interface RecognitionResult {
  isFinal: boolean;
  0: RecognitionAlternative;
}
interface RecognitionEvent {
  resultIndex: number;
  results: ArrayLike<RecognitionResult>;
}
interface Recognition {
  lang: string;
  interimResults: boolean;
  continuous: boolean;
  maxAlternatives: number;
  onresult: ((e: RecognitionEvent) => void) | null;
  onerror: ((e: { error: string }) => void) | null;
  onend: (() => void) | null;
  start(): void;
  stop(): void;
  abort(): void;
}
type RecognitionCtor = new () => Recognition;

function recognitionCtor(): RecognitionCtor | null {
  if (typeof window === "undefined") return null;
  const w = window as unknown as { SpeechRecognition?: RecognitionCtor; webkitSpeechRecognition?: RecognitionCtor };
  return w.SpeechRecognition ?? w.webkitSpeechRecognition ?? null;
}

function canRecord(): boolean {
  return typeof window !== "undefined" && !!navigator.mediaDevices?.getUserMedia && typeof MediaRecorder !== "undefined";
}

type Engine = "server" | "browser" | null;

function engine(): Engine {
  if (getVoiceCaps()?.stt && canRecord()) return "server";
  if (recognitionCtor()) return "browser";
  return null;
}

export function canRecognize(): boolean {
  return engine() !== null;
}

export type RecognitionError = "unsupported" | "denied" | "no-mic" | "no-speech" | "network" | "busy" | "failed";

export const RECOGNITION_ERRORS: Record<RecognitionError, string> = {
  unsupported: "Speech recognition isn't available here. Type your answer instead.",
  denied: "Microphone access is blocked. Allow it in your browser's site settings, or type your answer instead.",
  "no-mic": "No microphone was found. Connect one, or type your answer instead.",
  "no-speech": "We didn't hear anything. Tap the microphone and try again.",
  network: "The speech recognition service isn't reachable right now. Type your answer instead.",
  busy: "Speech checking is busy right now. Wait a few seconds and try again, or type your answer.",
  failed: "Speech recognition stopped unexpectedly. Try again.",
};

const MAX_RECORDING_MS = 8000;

/**
 * The microphone is requested only when `start()` is called, and is released
 * on stop, on unmount and when the tab is hidden, so it never stays on in
 * the background.
 */
export function useSpeechRecognition(lang: string) {
  const caps = useStore().voice; // re-render once server capabilities are known
  const [listening, setListening] = useState(false);
  const [processing, setProcessing] = useState(false);
  const [transcript, setTranscript] = useState("");
  const [interim, setInterim] = useState("");
  const [error, setError] = useState<RecognitionError | null>(null);
  const rec = useRef<Recognition | null>(null);
  const recorder = useRef<{ mr: MediaRecorder; stream: MediaStream; timer: ReturnType<typeof setTimeout>; discard: boolean } | null>(null);
  const seq = useRef(0);

  const releaseRecorder = useCallback((discard: boolean) => {
    const r = recorder.current;
    if (!r) return;
    r.discard = discard;
    clearTimeout(r.timer);
    if (r.mr.state !== "inactive") r.mr.stop(); // onstop uploads unless discarded
    r.stream.getTracks().forEach((t) => t.stop()); // microphone off
    recorder.current = null;
  }, []);

  const abort = useCallback(() => {
    seq.current++; // ignore any in-flight transcription
    rec.current?.abort();
    rec.current = null;
    releaseRecorder(true);
    setListening(false);
    setProcessing(false);
  }, [releaseRecorder]);

  useEffect(() => {
    const onHide = () => document.hidden && abort();
    document.addEventListener("visibilitychange", onHide);
    return () => {
      document.removeEventListener("visibilitychange", onHide);
      abort();
    };
  }, [abort]);

  const startServer = useCallback(async () => {
    let stream: MediaStream;
    try {
      stream = await navigator.mediaDevices.getUserMedia({ audio: true }); // permission prompt here
    } catch (e) {
      const name = (e as DOMException)?.name;
      setError(name === "NotAllowedError" || name === "SecurityError" ? "denied" : name === "NotFoundError" ? "no-mic" : "failed");
      return;
    }
    const type = ["audio/webm;codecs=opus", "audio/ogg;codecs=opus", "audio/webm", "audio/mp4"].find(
      (t) => MediaRecorder.isTypeSupported?.(t),
    );
    const mr = new MediaRecorder(stream, type ? { mimeType: type } : undefined);
    const chunks: Blob[] = [];
    const id = ++seq.current;
    // The closure keeps its own entry: the ref is cleared before onstop fires.
    const entry = { mr, stream, discard: false, timer: undefined as unknown as ReturnType<typeof setTimeout> };
    mr.ondataavailable = (e) => {
      if (e.data.size) chunks.push(e.data);
    };
    mr.onstop = async () => {
      setListening(false);
      if (entry.discard || id !== seq.current) return;
      const blob = new Blob(chunks, { type: mr.mimeType || "audio/webm" });
      if (blob.size < 1000) {
        setError("no-speech");
        return;
      }
      setProcessing(true);
      try {
        const { transcript: text } = await api.transcribe(blob, lang);
        if (id !== seq.current) return;
        if (!text.trim()) setError("no-speech");
        else setTranscript(text.trim());
      } catch (e) {
        // 429 = too many recordings, 503 = server busy: worth retrying in a moment.
        const busy = e instanceof ApiError && (e.status === 429 || e.status === 503) && e.code !== "STT_UNAVAILABLE";
        if (id === seq.current) setError(busy ? "busy" : "network");
      } finally {
        if (id === seq.current) setProcessing(false);
      }
    };
    entry.timer = setTimeout(() => recorder.current === entry && releaseRecorder(false), MAX_RECORDING_MS);
    recorder.current = entry;
    mr.start();
    setListening(true);
  }, [lang, releaseRecorder]);

  const startBrowser = useCallback(() => {
    const Ctor = recognitionCtor()!;
    const r = new Ctor();
    r.lang = lang;
    r.interimResults = true;
    r.continuous = false;
    r.maxAlternatives = 1;
    r.onresult = (e) => {
      let final = "";
      let partial = "";
      for (let i = 0; i < e.results.length; i++) {
        const res = e.results[i];
        if (res.isFinal) final += res[0].transcript;
        else partial += res[0].transcript;
      }
      if (final) setTranscript(final.trim());
      setInterim(partial.trim());
    };
    r.onerror = (e) => {
      const map: Record<string, RecognitionError> = {
        "not-allowed": "denied",
        "service-not-allowed": "denied",
        "audio-capture": "no-mic",
        "no-speech": "no-speech",
        network: "network",
      };
      if (e.error !== "aborted") setError(map[e.error] ?? "failed");
    };
    r.onend = () => {
      setListening(false);
      setInterim("");
      if (rec.current === r) rec.current = null;
    };
    try {
      r.start(); // permission prompt here
      rec.current = r;
      setListening(true);
    } catch {
      setError("failed");
    }
  }, [lang]);

  const start = useCallback(() => {
    abort();
    stopSpeaking(); // don't let the app's own audio be "heard"
    setError(null);
    setTranscript("");
    setInterim("");
    const e = engine();
    if (e === "server") void startServer();
    else if (e === "browser") startBrowser();
    else setError("unsupported");
  }, [abort, startBrowser, startServer]);

  /** Finish speaking: the recording is sent for transcription. */
  const stop = useCallback(() => {
    if (recorder.current) releaseRecorder(false);
    else rec.current?.stop();
  }, [releaseRecorder]);

  return {
    supported: caps !== undefined && canRecognize(),
    engine: engine(),
    listening,
    processing,
    transcript,
    interim,
    error,
    start,
    stop,
    abort,
    setTranscript,
  };
}
