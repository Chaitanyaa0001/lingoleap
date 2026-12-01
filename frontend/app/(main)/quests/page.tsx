import type { Metadata } from "next";
import { PageColumns, LeagueCard } from "@/components/layout/Rail";
import { Quests } from "@/components/pages/QuestsShop";

export const metadata: Metadata = { title: "Quests" };

export default function QuestsPage() {
  return (
    <PageColumns rail={<LeagueCard />}>
      <Quests />
    </PageColumns>
  );
}
