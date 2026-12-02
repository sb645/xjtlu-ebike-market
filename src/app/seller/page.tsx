import type { Metadata } from "next";
import { redirect } from "next/navigation";
import {
  SellerRoleBoundary,
  SellerWorkbenchClient,
} from "@/components/seller/SellerWorkbenchClient";
import { getSessionContext } from "@/lib/auth/session";
import { listSellerWorkspace } from "@/server/services/reservation.service";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "卖家工作台 · XJTLU 二手电动车平台",
};

export default async function SellerWorkbenchPage() {
  const session = await getSessionContext();
  if (!session) {
    redirect("/login?next=/seller");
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

  const workspace = await listSellerWorkspace(session.actor);
  return <SellerWorkbenchClient workspace={workspace} />;
}
