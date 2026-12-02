import type { Metadata } from "next";
import { redirect } from "next/navigation";
import {
  BuyerRoleBoundary,
  BuyerWorkspaceClient,
} from "@/components/reservations/BuyerWorkspaceClient";
import { getSessionContext } from "@/lib/auth/session";
import { listBuyerWorkspace } from "@/server/services/reservation.service";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "我的预约与收藏 · XJTLU 二手电动车平台",
};

export default async function ReservationsPage() {
  const session = await getSessionContext();
  if (!session) {
    redirect("/login?next=/reservations");
  }

  if (session.activeRole !== "BUYER") {
    return (
      <BuyerRoleBoundary
        activeRole={session.activeRole}
        canSwitchToBuyer={session.user.canBuy && !session.user.isAdmin}
      />
    );
  }

  const workspace = await listBuyerWorkspace(session.actor);
  return <BuyerWorkspaceClient workspace={workspace} />;
}
