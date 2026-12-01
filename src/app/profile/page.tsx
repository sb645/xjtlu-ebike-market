import type { CampusZone } from "@prisma/client";
import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { ProfileClient, type ProfileUser } from "@/components/auth/ProfileClient";
import { getSessionContext } from "@/lib/auth/session";
import { CAMPUS_ZONE_LABELS } from "@/lib/constants/xjtlu";

export const metadata: Metadata = {
  title: "个人中心 · XJTLU 二手电动车平台",
};

type SearchParams = Promise<Record<string, string | string[] | undefined>>;

function toCampusZone(value: string): CampusZone {
  return value in CAMPUS_ZONE_LABELS ? (value as CampusZone) : "SIP_NORTH";
}

export default async function ProfilePage({ searchParams }: { searchParams: SearchParams }) {
  const session = await getSessionContext();
  if (!session) {
    redirect("/login?next=/profile");
  }

  const params = await searchParams;
  const activateSeller = params.activateSeller === "1";

  const user: ProfileUser = {
    id: session.user.id,
    email: session.user.email,
    name: session.user.name,
    studentVerified: session.user.studentVerified,
    canBuy: session.user.canBuy,
    isSeller: session.user.isSeller,
    isAdmin: session.user.isAdmin,
    campusZone: toCampusZone(session.user.campusZone),
    contactWechat: session.user.contactWechat,
    contactPhone: session.user.contactPhone,
  };

  return (
    <ProfileClient
      user={user}
      activeRole={session.activeRole}
      activateSeller={activateSeller}
    />
  );
}
