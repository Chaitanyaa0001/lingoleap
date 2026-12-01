import type { Metadata } from "next";
import { LegalPage } from "@/components/landing/LegalPage";

export const metadata: Metadata = { title: "Terms" };

export default function TermsPage() {
  return (
    <LegalPage title="Terms" updated="1 December 2026">
      <p>LingoLeap is an independent learning project, provided free of charge and as is.</p>
      <h2>Learning content</h2>
      <p>
        Lessons are written for English speakers learning German. Pronunciation feedback is approximate practice feedback,
        not a professional assessment.
      </p>
      <h2>Rewards</h2>
      <p>XP, gems, hearts and other rewards are part of the game. They have no monetary value and can&apos;t be exchanged.</p>
      <h2>Demo account</h2>
      <p>The demo learner&apos;s progress can be reset at any time from Settings.</p>
    </LegalPage>
  );
}
