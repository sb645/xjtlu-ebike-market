import type { ActiveRole, CampusZone } from "@prisma/client";
import { conflict, forbidden, unauthorized } from "@/lib/api/errors";
import { hashPassword, verifyPassword } from "@/lib/auth/password";
import { assertCan } from "@/lib/auth/policy";
import {
  generateSessionToken,
  hashSessionToken,
  SESSION_TTL_DAYS,
  type SessionContext,
} from "@/lib/auth/session";
import { isXjtluEmail } from "@/lib/constants/xjtlu";
import { prisma } from "@/lib/prisma";
import type {
  AdminLoginInput,
  EnableSellerInput,
  LoginInput,
  RegisterInput,
} from "@/lib/validation/auth";

export interface SelfUserDto {
  id: string;
  email: string;
  name: string;
  studentVerified: boolean;
  canBuy: boolean;
  isSeller: boolean;
  isAdmin: boolean;
  campusZone: CampusZone;
  contactWechat: string | null;
  contactPhone: string | null;
}

// Constant-time balance dummy hash (64-byte scrypt key hex) when account is missing.
const DUMMY_SCRYPT_HASH = `scrypt$${"00".repeat(16)}$${"00".repeat(64)}`;

const USER_SELECT = {
  id: true,
  email: true,
  name: true,
  studentVerified: true,
  canBuy: true,
  isSeller: true,
  isAdmin: true,
  campusZone: true,
  contactWechat: true,
  contactPhone: true,
} as const;

export function toSelfUserDto(user: {
  id: string;
  email: string;
  name: string;
  studentVerified: boolean;
  canBuy: boolean;
  isSeller: boolean;
  isAdmin: boolean;
  campusZone: CampusZone;
  contactWechat: string | null;
  contactPhone: string | null;
}): SelfUserDto {
  return {
    id: user.id,
    email: user.email,
    name: user.name,
    studentVerified: user.studentVerified,
    canBuy: user.canBuy,
    isSeller: user.isSeller,
    isAdmin: user.isAdmin,
    campusZone: user.campusZone,
    contactWechat: user.contactWechat,
    contactPhone: user.contactPhone,
  };
}

function nextSessionExpiry(): Date {
  return new Date(Date.now() + SESSION_TTL_DAYS * 24 * 60 * 60 * 1000);
}

export async function registerUser(input: RegisterInput): Promise<{
  user: SelfUserDto;
  activeRole: "BUYER" | "SELLER";
  rawToken: string;
  expiresAt: Date;
}> {
  const email = input.email.trim().toLowerCase();
  const existing = await prisma.user.findUnique({
    where: { email },
    select: { id: true },
  });
  if (existing) {
    throw conflict("该邮箱已注册，请直接前往登录");
  }

  const passwordHash = await hashPassword(input.password);
  const isSeller = input.accountType === "seller";
  const activeRole: "BUYER" | "SELLER" = isSeller ? "SELLER" : "BUYER";
  const rawToken = generateSessionToken();
  const tokenHash = hashSessionToken(rawToken);
  const expiresAt = nextSessionExpiry();

  const user = await prisma.$transaction(async (tx) => {
    const created = await tx.user.create({
      data: {
        email,
        passwordHash,
        name: input.name.trim(),
        studentVerified: isXjtluEmail(email),
        canBuy: true,
        isSeller,
        isAdmin: false,
        campusZone: input.campusZone,
        contactWechat: input.contactWechat ?? null,
        contactPhone: input.contactPhone ?? null,
        status: "ACTIVE",
      },
      select: USER_SELECT,
    });

    await tx.session.create({
      data: {
        tokenHash,
        userId: created.id,
        activeRole,
        expiresAt,
      },
    });

    await tx.auditLog.create({
      data: {
        actorId: created.id,
        actorRole: activeRole,
        action: "USER_REGISTER",
        targetType: "User",
        targetId: created.id,
        metadata: {
          accountType: input.accountType,
          studentVerified: created.studentVerified,
        },
      },
    });

    return created;
  });

  return {
    user: toSelfUserDto(user),
    activeRole,
    rawToken,
    expiresAt,
  };
}

export async function loginUser(input: LoginInput): Promise<{
  user: SelfUserDto;
  activeRole: "BUYER" | "SELLER";
  needsSellerActivation: boolean;
  rawToken: string;
  expiresAt: Date;
}> {
  const email = input.email.trim().toLowerCase();
  const user = await prisma.user.findUnique({
    where: { email },
    select: {
      ...USER_SELECT,
      passwordHash: true,
      status: true,
    },
  });

  // Always verify password before inspecting role or capability to prevent account enumeration.
  const passwordValid = await verifyPassword(
    input.password,
    user?.passwordHash ?? DUMMY_SCRYPT_HASH,
  );
  if (!user || !passwordValid) {
    throw unauthorized("邮箱或密码错误");
  }

  const rawToken = generateSessionToken();
  const tokenHash = hashSessionToken(rawToken);
  const expiresAt = nextSessionExpiry();

  const { fresh, activeRole, needsSellerActivation } = await prisma.$transaction(async (tx) => {
    await tx.$queryRaw`SELECT id FROM "User" WHERE id = ${user.id} FOR UPDATE`;
    const current = await tx.user.findUnique({
      where: { id: user.id },
      select: {
        ...USER_SELECT,
        status: true,
      },
    });
    if (!current || current.status !== "ACTIVE") {
      throw forbidden("该账号已被封禁，请联系平台管理员");
    }
    if (current.isAdmin && !current.canBuy) {
      throw forbidden("管理员账号请前往独立管理后台入口登录");
    }

    const requiresSellerActivation = input.role === "SELLER" && !current.isSeller;
    const role: "BUYER" | "SELLER" = requiresSellerActivation ? "BUYER" : input.role;
    await tx.session.create({
      data: {
        tokenHash,
        userId: current.id,
        activeRole: role,
        expiresAt,
      },
    });
    return { fresh: current, activeRole: role, needsSellerActivation: requiresSellerActivation };
  });

  return {
    user: toSelfUserDto(fresh),
    activeRole,
    needsSellerActivation,
    rawToken,
    expiresAt,
  };
}

export async function loginAdmin(input: AdminLoginInput): Promise<{
  user: SelfUserDto;
  activeRole: "ADMIN";
  rawToken: string;
  expiresAt: Date;
}> {
  const email = input.email.trim().toLowerCase();
  const user = await prisma.user.findUnique({
    where: { email },
    select: {
      ...USER_SELECT,
      passwordHash: true,
      status: true,
    },
  });

  const passwordValid = await verifyPassword(
    input.password,
    user?.passwordHash ?? DUMMY_SCRYPT_HASH,
  );
  if (!user || !passwordValid) {
    throw unauthorized("管理员邮箱或密码错误");
  }

  const rawToken = generateSessionToken();
  const tokenHash = hashSessionToken(rawToken);
  const expiresAt = nextSessionExpiry();

  const fresh = await prisma.$transaction(async (tx) => {
    await tx.$queryRaw`SELECT id FROM "User" WHERE id = ${user.id} FOR UPDATE`;
    const current = await tx.user.findUnique({
      where: { id: user.id },
      select: {
        ...USER_SELECT,
        status: true,
      },
    });
    if (!current || current.status !== "ACTIVE") {
      throw forbidden("该账号已被封禁");
    }
    if (!current.isAdmin) {
      throw forbidden("该账号没有平台管理员权限");
    }
    await tx.session.create({
      data: {
        tokenHash,
        userId: current.id,
        activeRole: "ADMIN",
        expiresAt,
      },
    });
    await tx.auditLog.create({
      data: {
        actorId: current.id,
        actorRole: "ADMIN",
        action: "ADMIN_LOGIN",
        targetType: "User",
        targetId: current.id,
      },
    });
    return current;
  });

  return {
    user: toSelfUserDto(fresh),
    activeRole: "ADMIN",
    rawToken,
    expiresAt,
  };
}

export async function logoutSession(sessionId: string): Promise<void> {
  await prisma.session.deleteMany({
    where: { id: sessionId },
  });
}

export async function switchActiveRole(
  session: SessionContext,
  targetRole: "BUYER" | "SELLER",
): Promise<{
  user: SelfUserDto;
  activeRole: "BUYER" | "SELLER";
}> {
  assertCan(
    session.actor,
    "role:switch",
    { targetRole: targetRole as ActiveRole },
    "当前账号尚未开通卖家身份，请先前往个人中心一键开通",
  );

  const updatedSession = await prisma.session.update({
    where: { id: session.sessionId },
    data: { activeRole: targetRole },
    include: {
      user: { select: USER_SELECT },
    },
  });

  return {
    user: toSelfUserDto(updatedSession.user),
    activeRole: targetRole,
  };
}

export async function enableSellerCapability(
  session: SessionContext,
  input: EnableSellerInput,
): Promise<{
  user: SelfUserDto;
  activeRole: "SELLER";
}> {
  assertCan(session.actor, "seller:enable");

  const updatedUser = await prisma.$transaction(async (tx) => {
    const user = await tx.user.update({
      where: { id: session.user.id },
      data: {
        isSeller: true,
        ...(input.contactWechat !== undefined
          ? { contactWechat: input.contactWechat }
          : {}),
        ...(input.contactPhone !== undefined
          ? { contactPhone: input.contactPhone }
          : {}),
        ...(input.campusZone !== undefined ? { campusZone: input.campusZone } : {}),
      },
      select: USER_SELECT,
    });

    await tx.session.update({
      where: { id: session.sessionId },
      data: { activeRole: "SELLER" },
    });

    await tx.auditLog.create({
      data: {
        actorId: user.id,
        actorRole: "SELLER",
        action: "SELLER_ENABLED",
        targetType: "User",
        targetId: user.id,
      },
    });

    return user;
  });

  return {
    user: toSelfUserDto(updatedUser),
    activeRole: "SELLER",
  };
}
