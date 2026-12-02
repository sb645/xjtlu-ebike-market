import type { CampusZone } from "@prisma/client";
import { ArrowLeft } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { SellerRoleBoundary } from "@/components/seller/SellerWorkbenchClient";
import { VehicleForm } from "@/components/seller/VehicleForm";
import { getSessionContext } from "@/lib/auth/session";
import { CAMPUS_ZONE_LABELS } from "@/lib/constants/xjtlu";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "发布闲置电动车 · XJTLU 二手电动车平台",
};

function toCampusZone(value: string): CampusZone {
  return value in CAMPUS_ZONE_LABELS ? (value as CampusZone) : "SIP_NORTH";
}

export default async function NewVehiclePage() {
  const session = await getSessionContext();
  if (!session) {
    redirect("/login?next=/seller/new");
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

  return (
    <div className="mx-auto max-w-7xl space-y-6 px-4 py-6 sm:px-6 sm:py-8 lg:px-8">
      <div className="space-y-2">
        <Link
          href="/seller"
          className="inline-flex items-center gap-1 rounded text-sm text-muted hover:text-brand"
        >
          <ArrowLeft aria-hidden="true" className="size-4" />
          卖家工作台
        </Link>
        <div className="space-y-1">
          <h1 className="text-2xl font-semibold text-ink">发布闲置电动车</h1>
          <p className="text-sm text-muted">
            上传实拍照片并填写结构化车况；右侧会根据同类车数据实时给出定价建议。
          </p>
        </div>
      </div>
      <VehicleForm mode="create" defaultCampusZone={toCampusZone(session.user.campusZone)} />
    </div>
  );
}
