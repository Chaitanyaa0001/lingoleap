import type { Metadata } from "next";
import { PageColumns } from "@/components/layout/Rail";
import { Practice } from "@/components/pages/PracticeSounds";

export const metadata: Metadata = { title: "Practice" };

export default function PracticePage() {
  return (
    <PageColumns>
      <Practice />
    </PageColumns>
  );
}
