import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { SellerDashboardClient } from "@/components/analytics/SellerDashboardClient";
import { SellerRoleBoundary } from "@/components/seller/SellerWorkbenchClient";
import { getSessionContext } from "@/lib/auth/session";
import { getSellerDashboardAnalytics } from "@/server/services/seller-analytics.service";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "卖家经营看板 · XJTLU 二手电动车平台",
};

export default async function SellerDashboardPage() {
  const session = await getSessionContext();
  if (!session) {
    redirect("/login?next=/seller/dashboard");
  }

  if (session.activeRole !== "SELLER" || !session.user.isSeller) {
    return (
      <SellerRoleBoundary
        activeRole={session.activeRole === "ADMIN" ? "ADMIN" : "BUYER"}
        isSeller={session.user.isSeller}
        isAdmin={session.user.isAdmin}
      />
    );
  }

  const data = await getSellerDashboardAnalytics(session.actor);
  return <SellerDashboardClient initialData={data} />;
}
