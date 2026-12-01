import type { Metadata } from "next";
import { PageColumns } from "@/components/layout/Rail";
import { Settings, SettingsNav } from "@/components/pages/Settings";

export const metadata: Metadata = { title: "Settings" };

export default function SettingsPage() {
  return (
    <PageColumns rail={<SettingsNav />}>
      <Settings />
    </PageColumns>
  );
}
