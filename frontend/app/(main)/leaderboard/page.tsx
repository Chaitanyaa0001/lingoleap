import type { Metadata } from "next";
import { Leaderboard, StatusCard } from "@/components/pages/Leaderboard";
import { PageColumns } from "@/components/layout/Rail";

export const metadata: Metadata = { title: "Leaderboards" };

export default function LeaderboardPage() {
  return (
    <PageColumns rail={<StatusCard />}>
      <Leaderboard />
    </PageColumns>
  );
}
