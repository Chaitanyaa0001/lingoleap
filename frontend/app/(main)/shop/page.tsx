import type { Metadata } from "next";
import { DailyQuestsCard, PageColumns } from "@/components/layout/Rail";
import { Shop } from "@/components/pages/QuestsShop";

export const metadata: Metadata = { title: "Shop" };

export default function ShopPage() {
  return (
    <PageColumns rail={<DailyQuestsCard />}>
      <Shop />
    </PageColumns>
  );
}
