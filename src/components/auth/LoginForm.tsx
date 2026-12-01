"use client";

import type { ActiveRole } from "@prisma/client";
import { ArrowRight, CircleAlert, ShieldCheck, ShoppingBag, Store, type LucideIcon } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useId, useRef, useState, type FormEvent, type KeyboardEvent } from "react";
import {
  Badge,
  Button,
  Card,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
  FieldError,
  focusRingClass,
  Input,
  Label,
} from "@/components/ui";
import { ApiClientError, apiFetch } from "@/lib/api/client";
import { cn } from "@/lib/utils";

export type LoginRole = "BUYER" | "SELLER";

export interface DemoAccountOption {
  email: string;
  label: string;
}

export interface LoginDemoConfig {
  password: string;
  buyer: DemoAccountOption;
  seller: DemoAccountOption;
}

export interface LoginFormProps {
  /** Already sanitized same-origin path, or null when absent. */
  nextPath: string | null;
  initialRole?: LoginRole;
  /** Only provided by the server when `DEMO_MODE=true`. */
  demo?: LoginDemoConfig | null;
}

interface LoginResponse {
  user: { id: string; name: string };
  activeRole: Exclude<ActiveRole, "ADMIN">;
  needsSellerActivation: boolean;
}

type FieldErrors = Record<string, string[]>;

const ROLE_TABS: ReadonlyArray<{
  role: LoginRole;
  label: string;
  icon: LucideIcon;
  landing: string;
  description: string;
}> = [
  {
    role: "BUYER",
    label: "买家登录",
    icon: ShoppingBag,
    landing: "市场大厅",
    description: "浏览在售车辆、收藏心仪车型并发起预约看车。",
  },
  {
    role: "SELLER",
    label: "卖家登录",
    icon: Store,
    landing: "卖家工作台",
    description: "发布与管理车辆、处理买家预约并确认交割。尚未开通卖家权限的账号会被引导一键开通。",
  },
];

export function LoginForm({ nextPath, initialRole = "BUYER", demo = null }: LoginFormProps) {
  const router = useRouter();
  const baseId = useId();
  const tabRefs = useRef<Record<LoginRole, HTMLButtonElement | null>>({ BUYER: null, SELLER: null });

  const [role, setRole] = useState<LoginRole>(initialRole);
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const [fieldErrors, setFieldErrors] = useState<FieldErrors>({});

  const ids = {
    tab: (r: LoginRole) => `${baseId}-tab-${r}`,
    panel: `${baseId}-panel`,
    email: `${baseId}-email`,
    emailError: `${baseId}-email-error`,
    password: `${baseId}-password`,
    passwordError: `${baseId}-password-error`,
    formError: `${baseId}-form-error`,
  };

  const activeTab = ROLE_TABS.find((tab) => tab.role === role) ?? ROLE_TABS[0];

  function selectRole(next: LoginRole, focus = false) {
    setRole(next);
    setFormError(null);
    if (focus) tabRefs.current[next]?.focus();
  }

  function handleTabKeyDown(event: KeyboardEvent<HTMLButtonElement>) {
    if (event.key === "ArrowLeft" || event.key === "ArrowRight") {
      event.preventDefault();
      selectRole(role === "BUYER" ? "SELLER" : "BUYER", true);
    } else if (event.key === "Home") {
      event.preventDefault();
      selectRole("BUYER", true);
    } else if (event.key === "End") {
      event.preventDefault();
      selectRole("SELLER", true);
    }
  }

  function fillDemo(target: LoginRole) {
    if (!demo) return;
    const account = target === "SELLER" ? demo.seller : demo.buyer;
    setRole(target);
    setEmail(account.email);
    setPassword(demo.password);
    setFieldErrors({});
    setFormError(null);
  }

  function validate(): FieldErrors {
    const errors: FieldErrors = {};
    if (!email.trim()) errors.email = ["请输入登录邮箱"];
    if (!password) errors.password = ["请输入密码"];
    return errors;
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const clientErrors = validate();
    setFieldErrors(clientErrors);
    setFormError(null);
    if (Object.keys(clientErrors).length > 0) return;

    setSubmitting(true);
    try {
      const res = await apiFetch<LoginResponse>("/api/v1/auth/login", {
        method: "POST",
        body: { email: email.trim(), password, role },
        redirectOnUnauthorized: false,
      });

      if (res.needsSellerActivation) {
        router.push("/profile?activateSeller=1");
      } else if (res.activeRole === "SELLER") {
        router.push(nextPath && nextPath !== "/" ? nextPath : "/seller");
      } else {
        router.push(nextPath || "/");
      }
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

  const emailErr = fieldErrors.email;
  const passwordErr = fieldErrors.password;

  return (
    <div className="flex flex-col gap-4">
      <Card>
        <CardHeader className="gap-4">
          <div className="flex flex-col gap-1">
            <CardTitle className="text-lg">登录账号</CardTitle>
            <CardDescription>请选择本次登录的身份，同一账号可在两种视角间切换。</CardDescription>
          </div>

          {/* Buyer / Seller segmented tabs */}
          <div
            role="tablist"
            aria-label="选择登录身份"
            className="grid grid-cols-2 gap-1 rounded-lg border border-border bg-canvas p-1"
          >
            {ROLE_TABS.map((tab) => {
              const selected = tab.role === role;
              const Icon = tab.icon;
              return (
                <button
                  key={tab.role}
                  ref={(node) => {
                    tabRefs.current[tab.role] = node;
                  }}
                  id={ids.tab(tab.role)}
                  type="button"
                  role="tab"
                  aria-selected={selected}
                  aria-controls={ids.panel}
                  tabIndex={selected ? 0 : -1}
                  onClick={() => selectRole(tab.role)}
                  onKeyDown={handleTabKeyDown}
                  className={cn(
                    "inline-flex h-10 items-center justify-center gap-2 rounded-md text-sm font-medium transition-colors",
                    focusRingClass,
                    selected
                      ? "bg-surface text-brand shadow-[0_1px_2px_rgba(15,23,42,0.08)] ring-1 ring-border"
                      : "text-muted hover:text-ink",
                  )}
                >
                  <Icon aria-hidden="true" className="size-4" />
                  {tab.label}
                </button>
              );
            })}
          </div>
        </CardHeader>

        <CardContent>
          <div id={ids.panel} role="tabpanel" aria-labelledby={ids.tab(role)}>
            <div className="mb-5 rounded-lg border border-border bg-canvas px-3 py-2.5 text-xs leading-relaxed text-muted">
              <span className="font-medium text-ink">
                登录后默认进入「{activeTab.landing}」
              </span>
              <span className="mx-1.5 text-border" aria-hidden="true">
                |
              </span>
              {activeTab.description}
            </div>

            <form noValidate onSubmit={handleSubmit} className="flex flex-col gap-4">
              {formError ? (
                <div
                  id={ids.formError}
                  role="alert"
                  className="flex items-start gap-2 rounded-lg border border-danger/20 bg-danger/8 px-3 py-2.5 text-sm text-danger"
                >
                  <CircleAlert aria-hidden="true" className="mt-0.5 size-4 shrink-0" />
                  <span>{formError}</span>
                </div>
              ) : null}

              <div className="flex flex-col gap-1.5">
                <Label htmlFor={ids.email} required>
                  邮箱
                </Label>
                <Input
                  id={ids.email}
                  type="email"
                  name="email"
                  autoComplete="email"
                  inputMode="email"
                  placeholder="name@student.xjtlu.edu.cn"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  required
                  aria-invalid={emailErr ? true : undefined}
                  aria-describedby={emailErr ? ids.emailError : undefined}
                />
                <FieldError id={ids.emailError} message={emailErr} />
              </div>

              <div className="flex flex-col gap-1.5">
                <Label htmlFor={ids.password} required>
                  密码
                </Label>
                <Input
                  id={ids.password}
                  type="password"
                  name="password"
                  autoComplete="current-password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  required
                  aria-invalid={passwordErr ? true : undefined}
                  aria-describedby={passwordErr ? ids.passwordError : undefined}
                />
                <FieldError id={ids.passwordError} message={passwordErr} />
              </div>

              <Button type="submit" size="lg" className="mt-1 w-full" loading={submitting} loadingText="登录中…">
                以{role === "SELLER" ? "卖家" : "买家"}身份登录
              </Button>
            </form>
          </div>
        </CardContent>

        <CardFooter className="justify-between text-sm text-muted">
          <span>还没有账号？</span>
          <Link
            href="/register"
            className={cn("inline-flex items-center gap-1 rounded font-medium text-brand hover:underline", focusRingClass)}
          >
            注册西浦师生账号
            <ArrowRight aria-hidden="true" className="size-3.5" />
          </Link>
        </CardFooter>
      </Card>

      {demo ? (
        <Card className="border-dashed">
          <CardHeader className="pb-2">
            <div className="flex items-center justify-between gap-2">
              <CardTitle className="text-sm">考核演示快捷账号</CardTitle>
              <Badge variant="neutral">DEMO_MODE</Badge>
            </div>
            <CardDescription className="text-xs">
              一键填充演示账号与密码，并同步切换到对应登录身份；仍需点击登录按钮提交。
            </CardDescription>
          </CardHeader>
          <CardContent className="grid gap-2 sm:grid-cols-2">
            <DemoFillButton
              icon={ShoppingBag}
              label={demo.buyer.label}
              email={demo.buyer.email}
              selected={role === "BUYER" && email === demo.buyer.email}
              onClick={() => fillDemo("BUYER")}
            />
            <DemoFillButton
              icon={Store}
              label={demo.seller.label}
              email={demo.seller.email}
              selected={role === "SELLER" && email === demo.seller.email}
              onClick={() => fillDemo("SELLER")}
            />
          </CardContent>
        </Card>
      ) : null}

      <p className="text-center text-xs text-muted">
        <Link
          href="/admin/login"
          className={cn("inline-flex items-center gap-1 rounded hover:text-ink hover:underline", focusRingClass)}
        >
          <ShieldCheck aria-hidden="true" className="size-3.5" />
          平台管理后台入口
        </Link>
      </p>
    </div>
  );
}

function DemoFillButton({
  icon: Icon,
  label,
  email,
  selected,
  onClick,
}: {
  icon: LucideIcon;
  label: string;
  email: string;
  selected: boolean;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-pressed={selected}
      className={cn(
        "flex items-start gap-2.5 rounded-lg border px-3 py-2.5 text-left transition-colors",
        focusRingClass,
        selected
          ? "border-brand/40 bg-brand/8"
          : "border-border bg-surface hover:border-brand/30 hover:bg-canvas",
      )}
    >
      <Icon aria-hidden="true" className="mt-0.5 size-4 shrink-0 text-muted" />
      <span className="min-w-0">
        <span className="block text-sm font-medium text-ink">{label}</span>
        <span className="block truncate text-xs text-muted">{email}</span>
      </span>
    </button>
  );
}
