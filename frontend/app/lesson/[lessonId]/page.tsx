import type { Metadata } from "next";
import { Suspense } from "react";
import { LessonScreen, LessonSkeleton } from "@/components/lesson/LessonPlayer";
import { StateGate } from "@/components/StateGate";

export const metadata: Metadata = { title: "Lesson" };

async function Lesson({ params }: { params: PageProps<"/lesson/[lessonId]">["params"] }) {
  const { lessonId } = await params;
  return <LessonScreen lessonId={lessonId} />;
}

// Lesson ids come from the API (SQLite), so they're resolved per request.
// URL data is read inside <Suspense> so navigations into a lesson stay instant.
export default function LessonPage({ params }: PageProps<"/lesson/[lessonId]">) {
  return (
    <Suspense fallback={<LessonSkeleton />}>
      <StateGate>
        <Lesson params={params} />
      </StateGate>
    </Suspense>
  );
}
