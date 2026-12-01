/**
 * Display-only constants. Nothing here affects rewards or correctness:
 * prices, XP, hearts and answers all come from the backend.
 */
import type { FlagCode, Exercise, ShopItemId } from "./types";
import { pick } from "./utils";

export const UNIT_COLORS: Record<string, { main: string; dark: string }> = {
  green: { main: "#58cc02", dark: "#46a302" },
  purple: { main: "#ce82ff", dark: "#a568cc" },
  teal: { main: "#00cd9c", dark: "#00a47d" },
  blue: { main: "#1cb0f6", dark: "#1899d6" },
  orange: { main: "#ff9600", dark: "#cc7900" },
  pink: { main: "#ff86d0", dark: "#cc6ba6" },
};

export const STATUS_EMOJIS = ["😎", "🎉", "💪", "👀", "🍿", "🇺🇸", "🐸", "💯", "🔥", "🏆", "🌮", "😺"];

export const SHOP_DISPLAY: Record<ShopItemId, { description: string; icon: string; section: "Hearts" | "Power-Ups" }> = {
  refill: {
    description: "Get full hearts so you can worry less about making mistakes in a lesson.",
    icon: "heart",
    section: "Hearts",
  },
  freeze: {
    description: "Streak Freeze allows your streak to remain in place for one full day of inactivity.",
    icon: "freeze",
    section: "Power-Ups",
  },
  boost: {
    description: "Activate a 15-minute XP Boost and earn twice the XP for every lesson.",
    icon: "boost",
    section: "Power-Ups",
  },
};

/** Nodes worth more XP; shown on the path popover only (the server decides). */
export function xpLabel(kind: string, completed: boolean): number {
  return completed ? 5 : kind === "trophy" ? 20 : 10;
}

export function exerciseTitle(ex: Exercise, language: string): string {
  switch (ex.kind) {
    case "select":
      return `Which one of these is “${ex.prompt}”?`;
    case "assist":
      return "Select the correct meaning";
    case "translate":
      return ex.answerLang === "english" ? "Write this in English" : `Write this in ${language}`;
    case "listen":
      return "Tap what you hear";
    case "match":
      return "Tap the matching pairs";
    case "fill":
      return "Fill in the blank";
    case "type":
      return `Write this in ${language}`;
    case "speak":
      return "Speak this sentence";
  }
}

export function praise(): string {
  return pick(["Nicely done!", "Great job!", "Excellent!", "Amazing!", "Correct!", "You're on fire!", "Awesome!"], Math.random);
}

/**
 * Languages shown as "coming soon". They're display-only: there's no course
 * content or API for them yet (German is the only seeded course).
 */
export const UPCOMING_LANGUAGES: { flag: FlagCode; language: string; note: string }[] = [
  { flag: "us", language: "English", note: "For Spanish, Hindi and Portuguese speakers" },
  { flag: "es", language: "Spanish", note: "For English speakers" },
  { flag: "fr", language: "French", note: "For English speakers" },
  { flag: "it", language: "Italian", note: "For English speakers" },
  { flag: "jp", language: "Japanese", note: "For English speakers" },
  { flag: "br", language: "Portuguese", note: "For English speakers" },
];
