import type { Metadata } from "next";
import { LegalPage } from "@/components/landing/LegalPage";

export const metadata: Metadata = { title: "Privacy" };

export default function PrivacyPage() {
  return (
    <LegalPage title="Privacy" updated="1 December 2026">
      <p>
        LingoLeap is a demo application. There are no user accounts yet: everyone who opens the app uses one built-in demo
        learner.
      </p>
      <h2>What is stored</h2>
      <p>
        Your learning progress (lessons completed, XP, hearts, gems, streak, quests and settings) is stored in the LingoLeap
        server&apos;s own database. Your browser keeps only your theme preference.
      </p>
      <h2>Microphone and audio</h2>
      <p>
        The microphone is used only while you tap the microphone button in a speaking exercise. Recordings are transcribed by
        the LingoLeap server and are not saved. Spoken audio is generated on the LingoLeap server or by your browser.
      </p>
      <h2>Third parties</h2>
      <p>LingoLeap doesn&apos;t use advertising, analytics or tracking services.</p>
    </LegalPage>
  );
}
