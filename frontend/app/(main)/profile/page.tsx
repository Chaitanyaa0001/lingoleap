import type { Metadata } from "next";
import { PageColumns } from "@/components/layout/Rail";
import { FriendsRail, Profile } from "@/components/pages/Profile";

export const metadata: Metadata = { title: "Profile" };

export default function ProfilePage() {
  return (
    <PageColumns rail={<FriendsRail />}>
      <Profile />
    </PageColumns>
  );
}
