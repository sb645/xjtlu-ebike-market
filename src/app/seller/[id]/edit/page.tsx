import { ArrowLeft, LockKeyhole } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { PAGE_CONTAINER } from "@/components/layout/page-container";
import { MotionSection } from "@/components/motion/MotionPrimitives";
import { SellerRoleBoundary } from "@/components/seller/SellerWorkbenchClient";
import { VehicleForm } from "@/components/seller/VehicleForm";
import {
  buttonVariants,
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
  VehicleStatusBadge,
} from "@/components/ui";
import { ApiError } from "@/lib/api/errors";
import { getSessionContext } from "@/lib/auth/session";
import { cn } from "@/lib/utils";
import { getSellerVehicleForEdit } from "@/server/services/vehicle.service";
import type { SellerVehicleItemDto } from "@/types/transaction";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "编辑车辆 · XJTLU 二手电动车平台",
};

export default async function EditVehiclePage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const session = await getSessionContext();
  if (!session) {
    redirect(`/login?next=${encodeURIComponent(`/seller/${id}/edit`)}`);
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

  let vehicle: SellerVehicleItemDto | null;
  try {
    vehicle = await getSellerVehicleForEdit(session.actor, id);
  } catch (error) {
    // Another seller's vehicle: respond as "not found" so existence isn't leaked.
    if (error instanceof ApiError && (error.status === 403 || error.status === 404)) {
      notFound();
    }
    throw error;
  }
  if (!vehicle) {
    notFound();
  }

  if (vehicle.status === "RESERVED" || vehicle.status === "SOLD") {
    return (
      <MotionSection as="div" trigger="mount" className="mx-auto max-w-2xl px-4 py-12 sm:px-6 sm:py-16 lg:px-8">
        <Card className="relative overflow-hidden">
          <div aria-hidden="true" className="xj-hairline h-0.5 w-full" />
          <CardHeader className="gap-3 pt-6">
            <span
              aria-hidden="true"
              className="inline-flex size-12 items-center justify-center rounded-2xl bg-gradient-to-br from-iris/10 to-orchid/10 text-iris ring-1 ring-iris/15"
            >
              <LockKeyhole className="size-5" />
            </span>
            <div className="flex flex-wrap items-center gap-2">
              <CardTitle className="text-lg">该车辆当前不可编辑</CardTitle>
              <VehicleStatusBadge status={vehicle.status} />
            </div>
            <CardDescription>
              {vehicle.status === "SOLD"
                ? "车辆已线下成交，成交记录需保持不变，因此不再支持修改。"
                : "车辆已被买家预订锁定。为保证双方约定一致，需先在卖家工作台取消预订并释放车辆后才能修改。"}
            </CardDescription>
          </CardHeader>
          <CardContent className="flex flex-wrap gap-2">
            <Link href="/seller" className={cn(buttonVariants({ variant: "primary" }))}>
              返回卖家工作台
            </Link>
            <Link href={`/vehicles/${vehicle.id}`} className={buttonVariants({ variant: "outline" })}>
              查看车辆详情
            </Link>
          </CardContent>
        </Card>
      </MotionSection>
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
            Edit listing · 编辑车辆
          </p>
          <h1 className="text-[28px] font-semibold tracking-[-0.02em] text-ink sm:text-[32px]">编辑车辆</h1>
          <p className="text-sm text-muted">
            修改价格后将重新与同类车比较；明显偏离参考区间的价格会进入管理员核查。
          </p>
        </div>
      </MotionSection>
      <VehicleForm mode="edit" initial={vehicle} />
    </div>
  );
}
