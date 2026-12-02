"use client";

import type { ActiveRole, CampusZone } from "@prisma/client";
import {
  ArrowLeftRight,
  ArrowRight,
  BadgeCheck,
  CircleAlert,
  LayoutDashboard,
  ShieldCheck,
  ShoppingBag,
  Store,
  TriangleAlert,
  type LucideIcon,
} from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useId, useRef, useState, type FormEvent } from "react";
import {
  Badge,
  Button,
  buttonVariants,
  Card,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
  FieldError,
  Input,
  Label,
  RoleBadge,
  Select,
} from "@/components/ui";
import { FadeInItem, FadeInStagger, MotionSection } from "@/components/motion/MotionPrimitives";
import { ApiClientError, apiFetch } from "@/lib/api/client";
import {
  CAMPUS_ZONE_FULL_LABELS,
  CAMPUS_ZONE_LABELS,
  CAMPUS_ZONES_BY_CAMPUS,
} from "@/lib/constants/xjtlu";
import { cn } from "@/lib/utils";

/** Mirrors the server `SelfUserDto` (the signed-in user's own profile). */
export interface ProfileUser {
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

export interface ProfileClientProps {
  user: ProfileUser;
  activeRole: ActiveRole;
  /** `?activateSeller=1`: user tried a seller login without seller rights. */
  activateSeller: boolean;
}

type FieldErrors = Record<string, string[]>;

const ROLE_LANDING: Record<ActiveRole, { href: string; label: string }> = {
  BUYER: { href: "/", label: "前往市场大厅" },
  SELLER: { href: "/seller", label: "前往卖家工作台" },
  ADMIN: { href: "/admin/dashboard", label: "前往管理后台" },
};

export function ProfileClient({ user, activeRole, activateSeller }: ProfileClientProps) {
  const canSwitch = user.canBuy && user.isSeller && !user.isAdmin && activeRole !== "ADMIN";
  const canEnableSeller = !user.isSeller && !user.isAdmin;
  const showActivationNotice = activateSeller && canEnableSeller;

  return (
    <div className="mx-auto max-w-5xl space-y-6 px-4 py-8 sm:px-6 sm:py-10 lg:px-8">
      <MotionSection as="div" trigger="mount" className="flex flex-wrap items-end justify-between gap-4">
        <div className="space-y-2">
          <p className="inline-flex items-center gap-2 text-[11px] font-semibold tracking-[0.16em] text-muted uppercase">
            <span aria-hidden="true" className="h-px w-6 bg-gradient-to-r from-orchid to-iris" />
            Account · 账号与权限
          </p>
          <h1 className="text-[28px] font-semibold tracking-[-0.02em] text-ink sm:text-[32px]">个人中心</h1>
          <p className="text-sm text-muted">管理账号信息、身份权限与买卖视角。</p>
        </div>
        <Link
          href={ROLE_LANDING[activeRole].href}
          className={buttonVariants({ variant: "outline", size: "sm" })}
        >
          {ROLE_LANDING[activeRole].label}
          <ArrowRight aria-hidden="true" />
        </Link>
      </MotionSection>

      {showActivationNotice ? (
        <div
          role="status"
          className="flex items-start gap-3 rounded-2xl border border-warning/40 bg-gradient-to-br from-warning/10 to-orchid/[0.05] px-4 py-3.5"
        >
          <TriangleAlert aria-hidden="true" className="mt-0.5 size-5 shrink-0 text-warning" />
          <div className="space-y-0.5">
            <p className="text-sm font-semibold text-warning">卖家权限尚未开通</p>
            <p className="text-sm leading-relaxed text-ink">
              您刚才选择了卖家登录，但当前账号尚未开通卖家权限，补全校内联系方式即可立即开通并发布车辆。
            </p>
          </div>
        </div>
      ) : null}

      <FadeInStagger className="grid gap-6 lg:grid-cols-3">
        <FadeInItem className="space-y-6 lg:col-span-2">
          {showActivationNotice ? (
            <EnableSellerCard user={user} highlight autoFocus />
          ) : null}

          <AccountCard user={user} activeRole={activeRole} />

          {canSwitch ? <RoleSwitchCard activeRole={activeRole} /> : null}

          {canEnableSeller && !showActivationNotice ? <EnableSellerCard user={user} /> : null}

          {user.isAdmin ? (
            <Card>
              <CardHeader>
                <CardTitle>管理员账号</CardTitle>
                <CardDescription>
                  管理员账号独立于买卖身份，不参与车辆交易，仅用于平台治理与数据分析。
                </CardDescription>
              </CardHeader>
              <CardFooter>
                <Link
                  href="/admin/dashboard"
                  className={buttonVariants({ variant: "primary", size: "sm" })}
                >
                  <LayoutDashboard aria-hidden="true" />
                  进入管理后台
                </Link>
              </CardFooter>
            </Card>
          ) : null}
        </FadeInItem>

        <FadeInItem>
          <PermissionMatrixCard user={user} activeRole={activeRole} />
        </FadeInItem>
      </FadeInStagger>
    </div>
  );
}

/* -------------------------------------------------------------------------- */
/*                                Account card                                */
/* -------------------------------------------------------------------------- */

function AccountCard({ user, activeRole }: { user: ProfileUser; activeRole: ActiveRole }) {
  const initial = user.name.trim().charAt(0) || "西";
  return (
    <Card className="relative overflow-hidden">
      <div aria-hidden="true" className="xj-hairline h-0.5 w-full" />
      <CardHeader className="flex-row items-center gap-4 pt-6 pb-4">
        <span
          aria-hidden="true"
          className="inline-flex size-14 shrink-0 items-center justify-center rounded-full bg-[conic-gradient(from_200deg,#010544,#6d28d9,#ce57c1,#0d9488,#010544)] p-[2px] shadow-[0_10px_24px_-12px_rgba(109,40,217,0.7)]"
        >
          <span className="inline-flex size-full items-center justify-center rounded-full bg-brand text-lg font-semibold text-white">
            {initial}
          </span>
        </span>
        <div className="min-w-0 space-y-1">
          <div className="flex flex-wrap items-center gap-2">
            <CardTitle className="truncate text-lg">{user.name}</CardTitle>
            <RoleBadge role={activeRole} title="当前生效身份" />
          </div>
          <p className="truncate text-sm text-muted">{user.email}</p>
        </div>
      </CardHeader>
      <CardContent className="space-y-4">
        {user.studentVerified ? (
          <Badge variant="accent" className="py-1">
            <BadgeCheck aria-hidden="true" />
            西浦校内认证 · 邮箱域名已验证
          </Badge>
        ) : (
          <Badge variant="neutral" className="py-1">
            未校内认证 · 非西浦邮箱注册
          </Badge>
        )}

        <dl className="grid gap-2 border-t border-border/70 pt-4 text-sm sm:grid-cols-3">
          <InfoItem label="常用校区与公寓" value={CAMPUS_ZONE_FULL_LABELS[user.campusZone]} />
          <InfoItem label="微信号" value={user.contactWechat} />
          <InfoItem label="手机号" value={user.contactPhone} numeric />
        </dl>
      </CardContent>
    </Card>
  );
}

function InfoItem({
  label,
  value,
  numeric = false,
}: {
  label: string;
  value: string | null;
  numeric?: boolean;
}) {
  return (
    <div className="min-w-0 space-y-0.5 rounded-xl bg-canvas/70 px-3 py-2.5">
      <dt className="text-xs text-muted">{label}</dt>
      <dd className={cn("truncate font-medium", value ? "text-ink" : "text-muted", numeric && "tabular-nums")}>
        {value || "未填写"}
      </dd>
    </div>
  );
}

/* -------------------------------------------------------------------------- */
/*                             Permission matrix                              */
/* -------------------------------------------------------------------------- */

function PermissionMatrixCard({ user, activeRole }: { user: ProfileUser; activeRole: ActiveRole }) {
  const rows: Array<{
    role: ActiveRole;
    icon: LucideIcon;
    title: string;
    detail: string;
    granted: boolean;
  }> = [
    {
      role: "BUYER",
      icon: ShoppingBag,
      title: "买家能力",
      detail: "浏览、收藏、预约看车",
      granted: user.canBuy,
    },
    {
      role: "SELLER",
      icon: Store,
      title: "卖家能力",
      detail: "发布车辆、处理预约、确认交割",
      granted: user.isSeller,
    },
    {
      role: "ADMIN",
      icon: ShieldCheck,
      title: "平台管理",
      detail: "定价核查、用户治理、数据看板",
      granted: user.isAdmin,
    },
  ];

  return (
    <Card className="h-fit">
      <CardHeader>
        <CardTitle>权限矩阵</CardTitle>
        <CardDescription>账号具备的能力，以及当前生效的操作视角。</CardDescription>
      </CardHeader>
      <CardContent className="px-0 pb-0">
        <ul className="divide-y divide-border/70 border-t border-border/70">
          {rows.map(({ role, icon: Icon, title, detail, granted }) => {
            const current = role === activeRole;
            return (
              <li
                key={role}
                className={cn(
                  "relative flex items-start gap-3 px-5 py-3.5",
                  current && "bg-gradient-to-r from-iris/[0.07] to-orchid/[0.04]",
                )}
              >
                {current ? (
                  <span aria-hidden="true" className="absolute inset-y-2 left-0 w-0.5 rounded-full bg-gradient-to-b from-iris to-orchid" />
                ) : null}
                <Icon
                  aria-hidden="true"
                  className={cn("mt-0.5 size-4 shrink-0", granted ? "text-iris" : "text-muted")}
                  strokeWidth={1.75}
                />
                <div className="min-w-0 flex-1">
                  <p className={cn("text-sm font-medium", granted ? "text-ink" : "text-muted")}>
                    {title}
                  </p>
                  <p className="text-xs text-muted">{detail}</p>
                </div>
                <div className="flex shrink-0 flex-col items-end gap-1">
                  <Badge variant={granted ? "accent" : "neutral"}>{granted ? "已开通" : "未开通"}</Badge>
                  {current ? <Badge variant="midnight">当前视角</Badge> : null}
                </div>
              </li>
            );
          })}
        </ul>
      </CardContent>
      <CardFooter className="text-xs leading-relaxed text-muted">
        所有操作均按「当前视角」校验权限；切换买卖视角无需重新登录。
      </CardFooter>
    </Card>
  );
}

/* -------------------------------------------------------------------------- */
/*                              Role switch card                              */
/* -------------------------------------------------------------------------- */

function RoleSwitchCard({ activeRole }: { activeRole: ActiveRole }) {
  const router = useRouter();
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const target: "BUYER" | "SELLER" = activeRole === "SELLER" ? "BUYER" : "SELLER";

  async function handleSwitch() {
    setPending(true);
    setError(null);
    try {
      await apiFetch<{ activeRole: "BUYER" | "SELLER" }>("/api/v1/auth/switch-role", {
        method: "POST",
        body: { targetRole: target },
      });
      router.refresh();
    } catch (err) {
      setError(err instanceof ApiClientError ? err.message : "身份切换失败，请稍后重试");
    } finally {
      setPending(false);
    }
  }

  const options: Array<{ role: "BUYER" | "SELLER"; label: string; detail: string; icon: LucideIcon }> = [
    { role: "BUYER", label: "买家视角", detail: "逛市场、收藏与预约看车", icon: ShoppingBag },
    { role: "SELLER", label: "卖家视角", detail: "管理在售车辆与预约请求", icon: Store },
  ];

  return (
    <Card>
      <CardHeader>
        <CardTitle>买卖视角切换</CardTitle>
        <CardDescription>你的账号同时具备买家与卖家能力，可随时一键切换。</CardDescription>
      </CardHeader>
      <CardContent className="space-y-4">
        <div className="grid gap-3 sm:grid-cols-2">
          {options.map(({ role, label, detail, icon: Icon }) => {
            const current = role === activeRole;
            return (
              <div
                key={role}
                className={cn(
                  "flex items-start gap-3 rounded-2xl border px-3.5 py-3 transition-colors",
                  current
                    ? "border-iris/35 bg-gradient-to-br from-iris/[0.07] via-white to-orchid/[0.07] shadow-[0_12px_28px_-20px_rgba(109,40,217,0.8)]"
                    : "border-border bg-surface",
                )}
              >
                <Icon
                  aria-hidden="true"
                  className={cn("mt-0.5 size-4 shrink-0", current ? "text-iris" : "text-muted")}
                />
                <div className="min-w-0 flex-1">
                  <p className={cn("text-sm font-medium", current ? "text-brand" : "text-ink")}>{label}</p>
                  <p className="text-xs text-muted">{detail}</p>
                </div>
                {current ? <Badge variant="midnight">当前</Badge> : null}
              </div>
            );
          })}
        </div>
        {error ? (
          <p role="alert" className="flex items-center gap-1.5 text-sm text-danger">
            <CircleAlert aria-hidden="true" className="size-4 shrink-0" />
            {error}
          </p>
        ) : null}
      </CardContent>
      <CardFooter>
        <Button variant="outline" onClick={handleSwitch} loading={pending} loadingText="切换中…">
          <ArrowLeftRight aria-hidden="true" />
          切换为{target === "SELLER" ? "卖家" : "买家"}视角
        </Button>
      </CardFooter>
    </Card>
  );
}

/* -------------------------------------------------------------------------- */
/*                             Enable seller card                             */
/* -------------------------------------------------------------------------- */

function EnableSellerCard({
  user,
  highlight = false,
  autoFocus = false,
}: {
  user: ProfileUser;
  highlight?: boolean;
  autoFocus?: boolean;
}) {
  const router = useRouter();
  const baseId = useId();
  const id = (suffix: string) => `${baseId}-${suffix}`;
  const firstFieldRef = useRef<HTMLInputElement>(null);

  const [contactWechat, setContactWechat] = useState(user.contactWechat ?? "");
  const [contactPhone, setContactPhone] = useState(user.contactPhone ?? "");
  const [campusZone, setCampusZone] = useState<CampusZone>(user.campusZone);
  const [submitting, setSubmitting] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const [fieldErrors, setFieldErrors] = useState<FieldErrors>({});

  useEffect(() => {
    if (autoFocus) firstFieldRef.current?.focus();
  }, [autoFocus]);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const wechat = contactWechat.trim();
    const phone = contactPhone.trim();

    const errors: FieldErrors = {};
    if (!wechat && !phone) errors.contact = ["微信号与手机号至少填写一项，便于买家联系"];
    if (phone && !/^1\d{10}$/.test(phone)) errors.contactPhone = ["请输入 11 位中国大陆手机号"];
    setFieldErrors(errors);
    setFormError(null);
    if (Object.keys(errors).length > 0) return;

    const body: { contactWechat?: string; contactPhone?: string; campusZone: CampusZone } = {
      campusZone,
    };
    if (wechat) body.contactWechat = wechat;
    if (phone) body.contactPhone = phone;

    setSubmitting(true);
    try {
      await apiFetch<{ activeRole: "SELLER" }>("/api/v1/auth/enable-seller", {
        method: "POST",
        body,
      });
      router.push("/seller");
      router.refresh();
    } catch (error) {
      if (error instanceof ApiClientError) {
        setFieldErrors(error.fieldErrors ?? {});
        setFormError(error.message);
      } else {
        setFormError("网络异常，请检查连接后重试");
      }
      setSubmitting(false);
    }
  }

  const contactErr = fieldErrors.contact;
  const describe = (key: string) => {
    const own = fieldErrors[key]?.length ? id(`${key}-error`) : null;
    const group = contactErr ? id("contact-error") : null;
    return [own, group].filter(Boolean).join(" ") || undefined;
  };
  const invalid = (key: string) => (fieldErrors[key]?.length || contactErr ? true : undefined);

  return (
    <Card
      id="activate-seller"
      className={cn("relative overflow-hidden", highlight && "border-warning/60 ring-4 ring-warning/10")}
    >
      <form noValidate onSubmit={handleSubmit}>
        <CardHeader>
          <div className="flex items-center gap-2">
            <Store aria-hidden="true" className="size-4 text-orchid-strong" />
            <CardTitle>一键开通卖家身份</CardTitle>
          </div>
          <CardDescription>
            补全校内联系方式即可立即开通，开通后自动切换至卖家视角并保留原有买家能力。联系方式仅在你接受买家预约后向对方展示。
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          {formError ? (
            <div
              role="alert"
              className="flex items-start gap-2 rounded-xl border border-danger/20 bg-danger/8 px-3 py-2.5 text-sm text-danger"
            >
              <CircleAlert aria-hidden="true" className="mt-0.5 size-4 shrink-0" />
              <span>{formError}</span>
            </div>
          ) : null}

          <div className="grid gap-4 sm:grid-cols-2">
            <div className="flex flex-col gap-1.5">
              <Label htmlFor={id("contactWechat")}>微信号</Label>
              <Input
                ref={firstFieldRef}
                id={id("contactWechat")}
                autoComplete="off"
                placeholder="例如：xjtlu_rider"
                maxLength={40}
                value={contactWechat}
                onChange={(e) => setContactWechat(e.target.value)}
                aria-invalid={invalid("contactWechat")}
                aria-describedby={describe("contactWechat")}
              />
              <FieldError id={id("contactWechat-error")} message={fieldErrors.contactWechat} />
            </div>
            <div className="flex flex-col gap-1.5">
              <Label htmlFor={id("contactPhone")}>手机号</Label>
              <Input
                id={id("contactPhone")}
                type="tel"
                autoComplete="tel"
                inputMode="numeric"
                placeholder="11 位手机号"
                maxLength={11}
                value={contactPhone}
                onChange={(e) => setContactPhone(e.target.value)}
                aria-invalid={invalid("contactPhone")}
                aria-describedby={describe("contactPhone")}
              />
              <FieldError id={id("contactPhone-error")} message={fieldErrors.contactPhone} />
            </div>
          </div>
          <FieldError id={id("contact-error")} message={contactErr} />

          <div className="flex flex-col gap-1.5 sm:max-w-xs">
            <Label htmlFor={id("campusZone")}>常用校区与公寓</Label>
            <Select
              id={id("campusZone")}
              value={campusZone}
              onChange={(e) => setCampusZone(e.target.value as CampusZone)}
              aria-invalid={fieldErrors.campusZone ? true : undefined}
              aria-describedby={fieldErrors.campusZone ? id("campusZone-error") : undefined}
            >
              <optgroup label="苏州校区 · 四大公寓与教学区">
                {CAMPUS_ZONES_BY_CAMPUS.SUZHOU.map((value) => (
                  <option key={value} value={value}>
                    {CAMPUS_ZONE_LABELS[value]}
                  </option>
                ))}
              </optgroup>
              <optgroup label="太仓校区">
                <option value="TAICANG">太仓校区（含太仓宿舍）</option>
              </optgroup>
            </Select>
            <FieldError id={id("campusZone-error")} message={fieldErrors.campusZone} />
          </div>
        </CardContent>
        <CardFooter className="justify-between gap-3">
          <p className="text-xs text-muted">至少填写微信号或手机号中的一项。</p>
          <Button type="submit" loading={submitting} loadingText="开通中…">
            立即开通并切换为卖家
          </Button>
        </CardFooter>
      </form>
    </Card>
  );
}
