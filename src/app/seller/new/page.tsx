import type { CampusZone } from "@prisma/client";
import { ArrowLeft } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { PAGE_CONTAINER } from "@/components/layout/page-container";
import { MotionSection } from "@/components/motion/MotionPrimitives";
import { SellerRoleBoundary } from "@/components/seller/SellerWorkbenchClient";
import { VehicleForm } from "@/components/seller/VehicleForm";
import { getSessionContext } from "@/lib/auth/session";
import { CAMPUS_ZONE_LABELS } from "@/lib/constants/xjtlu";
import { cn } from "@/lib/utils";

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
    <div className={cn(PAGE_CONTAINER, "space-y-6 py-6 sm:py-8")}>
      <MotionSection as="div" trigger="mount" className="space-y-3">
        <Link
          href="/seller"
          className="inline-flex items-center gap-1.5 rounded-full border border-border/80 bg-white/80 px-3 py-1 text-sm font-medium text-ink shadow-[0_1px_2px_rgba(1,5,68,0.05)] transition-colors hover:border-iris/30 hover:text-brand focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-iris"
        >
          <ArrowLeft aria-hidden="true" className="size-4" />
          卖家工作台
        </Link>
        <div className="space-y-2">
          <p className="inline-flex items-center gap-2 text-[11px] font-semibold tracking-[0.16em] text-muted uppercase">
            <span aria-hidden="true" className="h-px w-6 bg-gradient-to-r from-orchid to-iris" />
            New listing · 发布车辆
          </p>
          <h1 className="text-[28px] font-semibold tracking-[-0.02em] text-ink sm:text-[32px]">发布闲置电动车</h1>
          <p className="text-sm text-muted">
            上传实拍照片并填写结构化车况；右侧会根据同类车数据实时给出定价建议。
          </p>
        </div>
      </MotionSection>
      <VehicleForm mode="create" defaultCampusZone={toCampusZone(session.user.campusZone)} />
    </div>
  );
}
