import type { Metadata } from "next";
import { PageColumns } from "@/components/layout/Rail";
import { Sounds } from "@/components/pages/PracticeSounds";

export const metadata: Metadata = { title: "Sounds" };

export default function SoundsPage() {
  return (
    <PageColumns>
      <Sounds />
    </PageColumns>
  );
}
