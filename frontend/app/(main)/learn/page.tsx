import type { Metadata } from "next";
import { LearningPath } from "@/components/learn/LearningPath";
import { PageColumns } from "@/components/layout/Rail";

export const metadata: Metadata = { title: "Learn" };

export default function LearnPage() {
  return (
    <PageColumns>
      <LearningPath />
    </PageColumns>
  );
}
