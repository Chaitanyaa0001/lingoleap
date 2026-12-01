"use client";

import { useState, type ReactNode } from "react";
import { canRecognize } from "@/lib/media";
import {
  errorMessage,
  resetProgress,
  restoreDemo,
  updateProfile,
  updateSettings,
  useAppState,
  useCourses,
  type Profile,
  type ThemePref,
} from "@/lib/store";
import { cn } from "@/lib/utils";
import { ComingSoonLanguages } from "../ComingSoonLanguages";
import { Flag, MoonIcon, SunIcon } from "../icons";
import { Mascot } from "../Mascot";
import { Button } from "../ui/Button";
import { Card, Modal, Toggle, toast } from "../ui/primitives";

const SECTIONS = [
  { id: "preferences", label: "Preferences" },
  { id: "profile", label: "Profile" },
  { id: "goal", label: "Daily goal" },
  { id: "courses", label: "Course" },
  { id: "data", label: "Progress data" },
];

const GOALS = [
  { xp: 10, label: "Casual" },
  { xp: 20, label: "Regular" },
  { xp: 30, label: "Serious" },
  { xp: 50, label: "Intense" },
];

const AVATAR_COLORS = ["#1cb0f6", "#58cc02", "#ce82ff", "#ff9600", "#ff4b4b", "#ff86d0", "#00cd9c"];

function Section({ id, title, children }: { id: string; title: string; children: ReactNode }) {
  return (
    <section id={id} className="scroll-mt-24">
      <h2 className="mb-4 text-[24px] font-extrabold text-ink-strong">{title}</h2>
      {children}
    </section>
  );
}

function Row({ label, hint, children, stack }: { label: string; hint?: string; children: ReactNode; stack?: boolean }) {
  return (
    <div className={cn("flex justify-between gap-4 py-4", stack ? "flex-col sm:flex-row sm:items-center" : "items-center")}>
      <div className="min-w-0">
        <p className="text-[17px] font-bold text-ink-strong">{label}</p>
        {hint && <p className="text-[15px] text-muted">{hint}</p>}
      </div>
      {children}
    </div>
  );
}

const field =
  "h-12 w-full rounded-xl border-2 border-line bg-bg-soft px-4 text-[17px] text-ink-strong outline-none transition-colors placeholder:text-muted focus:border-[var(--select-border)]";

/** Run an action; toast success or the server's error message. */
function act(p: Promise<unknown>, ok?: string) {
  return p.then(
    () => ok && toast(ok, "success"),
    (e) => toast(errorMessage(e), "error"),
  );
}

export function Settings() {
  const s = useAppState();
  const courses = useCourses();
  const [saving, setSaving] = useState(false);
  const { settings } = s;
  const [draft, setDraft] = useState<Pick<Profile, "name" | "username" | "email">>(() => ({
    name: s.profile.name,
    username: s.profile.username,
    email: s.profile.email,
  }));
  const [confirm, setConfirm] = useState<"reset" | "demo" | null>(null);

  const dirty = draft.name !== s.profile.name || draft.username !== s.profile.username || draft.email !== s.profile.email;
  const usernameValid = /^[a-z0-9._]{3,20}$/i.test(draft.username);
  const emailValid = !draft.email || /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(draft.email);

  return (
    <div className="space-y-10">
      <div className="flex items-center justify-between">
        <h1 className="text-[28px] font-extrabold text-ink-strong">Settings</h1>
      </div>

      <Section id="preferences" title="Preferences">
        <Card className="py-2">
          <p className="pt-3 text-[15px] font-extrabold uppercase tracking-[0.8px] text-muted">Appearance</p>
          <Row label="Dark mode" hint="Choose how LingoLeap looks to you" stack>
            <div className="flex self-start rounded-xl sm:self-auto border-2 border-line p-1">
              {(
                [
                  { v: "light", label: "Off", icon: <SunIcon size={18} /> },
                  { v: "dark", label: "On", icon: <MoonIcon size={18} /> },
                  { v: "system", label: "System", icon: null },
                ] as { v: ThemePref; label: string; icon: ReactNode }[]
              ).map((o) => (
                <button
                  key={o.v}
                  onClick={() => act(updateSettings({ theme: o.v }))}
                  aria-pressed={settings.theme === o.v}
                  className={cn(
                    "flex items-center gap-1.5 rounded-lg px-3 py-2 text-[13px] font-extrabold uppercase tracking-[0.5px] transition-colors",
                    settings.theme === o.v ? "bg-duo-blue text-white" : "text-muted-strong hover:bg-hover dark:text-ink",
                  )}
                >
                  {o.icon}
                  {o.label}
                </button>
              ))}
            </div>
          </Row>
          <p className="border-t-2 border-line pt-4 text-[15px] font-extrabold uppercase tracking-[0.8px] text-muted">Lesson experience</p>
          <div className="divide-y-2 divide-line">
            <Row label="Sound effects">
              <Toggle label="Sound effects" checked={settings.sound} onChange={(v) => act(updateSettings({ sound: v }))} />
            </Row>
            <Row label="Animations">
              <Toggle label="Animations" checked={settings.animations} onChange={(v) => act(updateSettings({ animations: v }))} />
            </Row>
            <Row label="Motivational messages">
              <Toggle label="Motivational messages" checked={settings.motivational} onChange={(v) => act(updateSettings({ motivational: v }))} />
            </Row>
            <Row label="Listening exercises">
              <Toggle label="Listening exercises" checked={settings.listening} onChange={(v) => act(updateSettings({ listening: v }))} />
            </Row>
            <Row
              label="Speaking exercises"
              hint={canRecognize() ? "Uses your microphone; approximate feedback" : "Speech recognition isn't available (install the server's speech model)"}
            >
              <Toggle label="Speaking exercises" checked={settings.speaking} onChange={(v) => act(updateSettings({ speaking: v }))} />
            </Row>
          </div>
        </Card>
      </Section>

      <Section id="profile" title="Profile">
        <Card className="space-y-5">
          <div className="flex items-center gap-4">
            <span
              className="flex h-16 w-16 items-center justify-center rounded-full text-2xl font-black text-white"
              style={{ background: s.profile.avatarColor }}
            >
              {(draft.name[0] ?? "?").toUpperCase()}
            </span>
            <div className="flex flex-wrap gap-2">
              {AVATAR_COLORS.map((c) => (
                <button
                  key={c}
                  aria-label={`Avatar color ${c}`}
                  onClick={() => act(updateProfile({ avatarColor: c }))}
                  className={cn("h-8 w-8 rounded-full border-4 transition-transform hover:scale-110", s.profile.avatarColor === c ? "border-ink-strong" : "border-transparent")}
                  style={{ background: c }}
                />
              ))}
            </div>
          </div>
          <label className="block">
            <span className="mb-2 block text-[15px] font-extrabold text-ink-strong">Name</span>
            <input className={field} value={draft.name} maxLength={30} onChange={(e) => setDraft({ ...draft, name: e.target.value })} />
          </label>
          <label className="block">
            <span className="mb-2 block text-[15px] font-extrabold text-ink-strong">Username</span>
            <input className={cn(field, !usernameValid && "border-duo-red!")} value={draft.username} onChange={(e) => setDraft({ ...draft, username: e.target.value })} />
            {!usernameValid && <span className="mt-1 block text-sm font-bold text-duo-red">3–20 letters, numbers, dots or underscores</span>}
          </label>
          <label className="block">
            <span className="mb-2 block text-[15px] font-extrabold text-ink-strong">Email</span>
            <input className={cn(field, !emailValid && "border-duo-red!")} type="email" placeholder="you@example.com" value={draft.email} onChange={(e) => setDraft({ ...draft, email: e.target.value })} />
          </label>
          <Button
            variant="secondary"
            disabled={!dirty || !usernameValid || !emailValid || !draft.name.trim() || saving}
            onClick={async () => {
              setSaving(true);
              await act(updateProfile({ ...draft, name: draft.name.trim() }), "Changes saved!");
              setSaving(false);
            }}
          >
            Save changes
          </Button>
        </Card>
      </Section>

      <Section id="goal" title="Daily goal">
        <Card className="p-0">
          {GOALS.map((g, i) => (
            <button
              key={g.xp}
              onClick={() => act(updateSettings({ dailyGoal: g.xp }))}
              className={cn(
                "flex w-full items-center justify-between px-6 py-4 text-[17px] font-bold transition-colors",
                i > 0 && "border-t-2 border-line",
                settings.dailyGoal === g.xp ? "bg-[var(--select-bg)] text-[var(--select-text)]" : "text-ink-strong hover:bg-hover",
              )}
            >
              <span>{g.label}</span>
              <span>{g.xp} XP per day</span>
            </button>
          ))}
        </Card>
      </Section>

      <Section id="courses" title="Course">
        <Card className="flex items-center gap-4">
          <Flag code={s.activeCourse} width={44} />
          <div className="flex-1">
            <p className="text-[17px] font-extrabold text-ink-strong">{courses[s.activeCourse]?.language}</p>
            <p className="text-[15px] text-muted-strong dark:text-muted">
              For English speakers: instructions, hints and translations are in English.
            </p>
          </div>
        </Card>
        <Card className="mt-4">
          <p className="text-[15px] font-extrabold uppercase tracking-[0.8px] text-muted">More languages</p>
          <ComingSoonLanguages className="mt-1" />
        </Card>
      </Section>

      <Section id="data" title="Progress data">
        <Card className="space-y-4">
          <p className="text-muted-strong dark:text-ink">
            Your progress is saved on the LingoLeap server (SQLite). This is the built-in demo account; there is no login yet.
          </p>
          <div className="flex flex-col gap-3 sm:flex-row">
            <Button variant="outline" className="flex-1" onClick={() => setConfirm("demo")}>
              Load demo progress
            </Button>
            <Button variant="danger" className="flex-1" onClick={() => setConfirm("reset")}>
              Reset progress
            </Button>
          </div>
        </Card>
      </Section>

      <Modal open={!!confirm} onClose={() => setConfirm(null)}>
        <div className="text-center">
          <Mascot mood={confirm === "reset" ? "sad" : "happy"} size={110} className="mx-auto" />
          <h3 className="mt-3 text-2xl font-extrabold text-ink-strong">
            {confirm === "reset" ? "Reset all progress?" : "Load demo progress?"}
          </h3>
          <p className="mt-2 text-muted-strong dark:text-ink">
            {confirm === "reset"
              ? "Your XP, streak, gems and lesson progress will be erased. This can't be undone."
              : "This replaces your current progress with the demo learner's data."}
          </p>
          <div className="mt-6 flex flex-col gap-3">
            <Button
              variant={confirm === "reset" ? "danger" : "primary"}
              onClick={() => {
                const mode = confirm;
                setConfirm(null);
                act(mode === "reset" ? resetProgress() : restoreDemo(), mode === "reset" ? "Progress reset" : "Demo progress loaded");
              }}
            >
              {confirm === "reset" ? "Reset" : "Load demo"}
            </Button>
            <Button variant="ghost" onClick={() => setConfirm(null)}>
              Cancel
            </Button>
          </div>
        </div>
      </Modal>
    </div>
  );
}

export function SettingsNav() {
  return (
    <Card className="p-3">
      <p className="px-3 pb-2 pt-2 text-[15px] font-extrabold uppercase tracking-[0.8px] text-muted">Account</p>
      {SECTIONS.map((sec) => (
        <a key={sec.id} href={`#${sec.id}`} className="block rounded-xl px-3 py-2.5 text-[17px] font-bold text-ink-strong transition-colors hover:bg-hover">
          {sec.label}
        </a>
      ))}
    </Card>
  );
}
