"use client";

import type { CampusZone } from "@prisma/client";
import { ArrowRight, BadgeCheck, Check, CircleAlert, Info, ShoppingBag, Store, type LucideIcon } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useId, useState, type FormEvent } from "react";
import {
  Button,
  Card,
  CardContent,
  CardFooter,
  FieldError,
  focusRingClass,
  Input,
  Label,
  Select,
} from "@/components/ui";
import { ApiClientError, apiFetch } from "@/lib/api/client";
import {
  CAMPUS_ZONE_LABELS,
  CAMPUS_ZONES_BY_CAMPUS,
  isXjtluEmail,
} from "@/lib/constants/xjtlu";
import { cn } from "@/lib/utils";

type AccountType = "buyer" | "seller";
type FieldErrors = Record<string, string[]>;

interface RegisterResponse {
  user: { id: string; name: string };
  activeRole: "BUYER" | "SELLER";
}

interface RegisterBody {
  email: string;
  password: string;
  name: string;
  campusZone: CampusZone;
  accountType: AccountType;
  contactWechat?: string;
  contactPhone?: string;
}

const ACCOUNT_TYPES: ReadonlyArray<{
  value: AccountType;
  title: string;
  detail: string;
  icon: LucideIcon;
}> = [
  {
    value: "buyer",
    title: "我是买家",
    detail: "浏览、收藏与预约看车。之后可随时在个人中心一键开通卖家身份。",
    icon: ShoppingBag,
  },
  {
    value: "seller",
    title: "我是卖家",
    detail: "发布电动车、处理预约，同时保留买车能力，可随时切换视角。",
    icon: Store,
  },
];

const MIN_PASSWORD_LENGTH = 8;

export function RegisterForm() {
  const router = useRouter();
  const baseId = useId();
  const id = (suffix: string) => `${baseId}-${suffix}`;

  const [accountType, setAccountType] = useState<AccountType>("buyer");
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [campusZone, setCampusZone] = useState<CampusZone | "">("");
  const [contactWechat, setContactWechat] = useState("");
  const [contactPhone, setContactPhone] = useState("");

  const [submitting, setSubmitting] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const [fieldErrors, setFieldErrors] = useState<FieldErrors>({});

  const isSeller = accountType === "seller";
  const trimmedEmail = email.trim();
  const emailLooksComplete = /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(trimmedEmail);
  const xjtluVerified = emailLooksComplete && isXjtluEmail(trimmedEmail);

  function validate(): FieldErrors {
    const errors: FieldErrors = {};
    if (!name.trim()) errors.name = ["请填写昵称或姓名"];
    if (!trimmedEmail) errors.email = ["请填写邮箱"];
    else if (!emailLooksComplete) errors.email = ["邮箱格式不正确"];
    if (password.length < MIN_PASSWORD_LENGTH) {
      errors.password = [`密码至少 ${MIN_PASSWORD_LENGTH} 位`];
    }
    if (confirmPassword !== password) errors.confirmPassword = ["两次输入的密码不一致"];
    if (!campusZone) errors.campusZone = ["请选择常用校区"];
    if (isSeller && !contactWechat.trim() && !contactPhone.trim()) {
      errors.contact = ["卖家需至少填写微信号或手机号中的一项，便于买家联系"];
    }
    if (isSeller && contactPhone.trim() && !/^1\d{10}$/.test(contactPhone.trim())) {
      errors.contactPhone = ["请输入 11 位中国大陆手机号"];
    }
    return errors;
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const clientErrors = validate();
    setFieldErrors(clientErrors);
    setFormError(null);
    if (Object.keys(clientErrors).length > 0 || !campusZone) return;

    const body: RegisterBody = {
      email: trimmedEmail,
      password,
      name: name.trim(),
      campusZone,
      accountType,
    };
    if (isSeller) {
      if (contactWechat.trim()) body.contactWechat = contactWechat.trim();
      if (contactPhone.trim()) body.contactPhone = contactPhone.trim();
    }

    setSubmitting(true);
    try {
      const res = await apiFetch<RegisterResponse>("/api/v1/auth/register", {
        method: "POST",
        body,
        redirectOnUnauthorized: false,
      });
      router.push(res.activeRole === "SELLER" ? "/seller" : "/");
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

  /** Props wiring `aria-invalid` + `aria-describedby` to a field's error/hint ids. */
  function fieldA11y(key: string, hintId?: string) {
    const hasError = Boolean(fieldErrors[key]?.length);
    const describedBy = [hasError ? id(`${key}-error`) : null, hintId ?? null]
      .filter(Boolean)
      .join(" ");
    return {
      "aria-invalid": hasError ? (true as const) : undefined,
      "aria-describedby": describedBy || undefined,
    };
  }

  const contactGroupError = fieldErrors.contact;

  return (
    <Card className="relative overflow-hidden">
      <div aria-hidden="true" className="xj-hairline h-0.5 w-full" />
      <form noValidate onSubmit={handleSubmit}>
        <CardContent className="flex flex-col gap-6 pt-6">
          {formError ? (
            <div
              role="alert"
              className="flex items-start gap-2 rounded-xl border border-danger/20 bg-danger/8 px-3 py-2.5 text-sm text-danger"
            >
              <CircleAlert aria-hidden="true" className="mt-0.5 size-4 shrink-0" />
              <span>{formError}</span>
            </div>
          ) : null}

          {/* Account type cards */}
          <fieldset className="flex flex-col gap-2">
            <legend className="mb-2 text-sm font-medium text-ink">选择账号类型</legend>
            <div className="grid gap-3 sm:grid-cols-2">
              {ACCOUNT_TYPES.map((option) => {
                const checked = accountType === option.value;
                const Icon = option.icon;
                return (
                  <label
                    key={option.value}
                    className={cn(
                      "relative flex cursor-pointer gap-3 overflow-hidden rounded-2xl border p-4 transition-[border-color,background-color,box-shadow,transform] duration-200 active:scale-[0.99]",
                      "has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-offset-2 has-[:focus-visible]:outline-iris",
                      checked
                        ? "border-iris/40 bg-gradient-to-br from-iris/[0.07] via-white to-orchid/[0.07] shadow-[0_12px_28px_-18px_rgba(109,40,217,0.7)]"
                        : "border-border bg-surface hover:border-iris/30 hover:bg-canvas",
                    )}
                  >
                    <input
                      type="radio"
                      name="accountType"
                      value={option.value}
                      checked={checked}
                      onChange={() => setAccountType(option.value)}
                      className="sr-only"
                    />
                    <span
                      aria-hidden="true"
                      className={cn(
                        "inline-flex size-10 shrink-0 items-center justify-center rounded-xl ring-1 transition-colors",
                        checked
                          ? "bg-gradient-to-br from-brand to-iris text-white ring-transparent shadow-[0_6px_14px_-6px_rgba(1,5,68,0.6)]"
                          : "bg-canvas text-muted ring-border",
                      )}
                    >
                      <Icon className="size-4" strokeWidth={1.75} />
                    </span>
                    <span className="min-w-0 pr-5">
                      <span className="block text-sm font-semibold text-ink">{option.title}</span>
                      <span className="mt-0.5 block text-xs leading-relaxed text-muted">
                        {option.detail}
                      </span>
                    </span>
                    <span
                      aria-hidden="true"
                      className={cn(
                        "absolute top-3 right-3 inline-flex size-5 items-center justify-center rounded-full border transition-colors",
                        checked ? "border-transparent bg-gradient-to-br from-iris to-orchid text-white" : "border-border bg-surface",
                      )}
                    >
                      {checked ? <Check className="size-3" strokeWidth={3} /> : null}
                    </span>
                  </label>
                );
              })}
            </div>
            <p className="text-xs text-muted">管理员账号由平台统一分配，不开放注册。</p>
          </fieldset>

          {/* Basic info */}
          <div className="grid gap-4 sm:grid-cols-2">
            <div className="flex flex-col gap-1.5 sm:col-span-2">
              <Label htmlFor={id("email")} required>
                邮箱
              </Label>
              <Input
                id={id("email")}
                type="email"
                autoComplete="email"
                inputMode="email"
                placeholder="name@student.xjtlu.edu.cn"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                required
                {...fieldA11y("email", id("email-hint"))}
              />
              <FieldError id={id("email-error")} message={fieldErrors.email} />
              <p
                id={id("email-hint")}
                aria-live="polite"
                className={cn(
                  "flex items-start gap-1.5 text-xs leading-5",
                  xjtluVerified ? "text-accent-strong" : "text-muted",
                )}
              >
                {xjtluVerified ? (
                  <>
                    <BadgeCheck aria-hidden="true" className="mt-0.5 size-3.5 shrink-0" />
                    <span>西浦邮箱已识别，注册后将自动获得「校内认证」标识。</span>
                  </>
                ) : emailLooksComplete ? (
                  <>
                    <Info aria-hidden="true" className="mt-0.5 size-3.5 shrink-0" />
                    <span>
                      非西浦邮箱也可注册，但不会显示校内认证标识。使用 @student.xjtlu.edu.cn /
                      @xjtlu.edu.cn 将自动获得校内认证标识。
                    </span>
                  </>
                ) : (
                  <>
                    <Info aria-hidden="true" className="mt-0.5 size-3.5 shrink-0" />
                    <span>使用 @student.xjtlu.edu.cn / @xjtlu.edu.cn 将自动获得校内认证标识。</span>
                  </>
                )}
              </p>
            </div>

            <div className="flex flex-col gap-1.5">
              <Label htmlFor={id("name")} required>
                昵称 / 姓名
              </Label>
              <Input
                id={id("name")}
                autoComplete="nickname"
                placeholder="例如：张同学"
                maxLength={40}
                value={name}
                onChange={(e) => setName(e.target.value)}
                required
                {...fieldA11y("name")}
              />
              <FieldError id={id("name-error")} message={fieldErrors.name} />
            </div>

            <div className="flex flex-col gap-1.5">
              <Label htmlFor={id("campusZone")} required>
                常用校区
              </Label>
              <Select
                id={id("campusZone")}
                value={campusZone}
                onChange={(e) => setCampusZone(e.target.value as CampusZone | "")}
                required
                {...fieldA11y("campusZone")}
              >
                <option value="" disabled>
                  请选择
                </option>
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

            <div className="flex flex-col gap-1.5">
              <Label htmlFor={id("password")} required>
                密码
              </Label>
              <Input
                id={id("password")}
                type="password"
                autoComplete="new-password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                required
                {...fieldA11y("password", id("password-hint"))}
              />
              <FieldError id={id("password-error")} message={fieldErrors.password} />
              <p id={id("password-hint")} className="text-xs text-muted">
                至少 {MIN_PASSWORD_LENGTH} 位，建议包含字母与数字。
              </p>
            </div>

            <div className="flex flex-col gap-1.5">
              <Label htmlFor={id("confirmPassword")} required>
                确认密码
              </Label>
              <Input
                id={id("confirmPassword")}
                type="password"
                autoComplete="new-password"
                value={confirmPassword}
                onChange={(e) => setConfirmPassword(e.target.value)}
                required
                {...fieldA11y("confirmPassword")}
              />
              <FieldError id={id("confirmPassword-error")} message={fieldErrors.confirmPassword} />
            </div>
          </div>

          {/* Seller contact (expands for seller accounts) */}
          {isSeller ? (
            <fieldset
              className={cn(
                "flex flex-col gap-4 rounded-2xl border p-4",
                contactGroupError ? "border-danger/40" : "border-orchid/20 bg-gradient-to-br from-orchid/[0.04] to-iris/[0.04]",
              )}
              aria-describedby={contactGroupError ? id("contact-error") : id("contact-hint")}
            >
              <legend className="px-1 text-sm font-medium text-ink">
                卖家联系方式
                <span className="ml-1 text-xs font-normal text-muted">（至少填写一项）</span>
              </legend>
              <p id={id("contact-hint")} className="-mt-1 text-xs leading-relaxed text-muted">
                仅在买家预约被你接受后展示给对方，用于约定验车与交割。
              </p>
              <div className="grid gap-4 sm:grid-cols-2">
                <div className="flex flex-col gap-1.5">
                  <Label htmlFor={id("contactWechat")}>微信号</Label>
                  <Input
                    id={id("contactWechat")}
                    autoComplete="off"
                    placeholder="例如：xjtlu_rider"
                    maxLength={40}
                    value={contactWechat}
                    onChange={(e) => setContactWechat(e.target.value)}
                    {...fieldA11y(contactGroupError ? "contact" : "contactWechat")}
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
                    {...fieldA11y(
                      fieldErrors.contactPhone ? "contactPhone" : contactGroupError ? "contact" : "contactPhone",
                    )}
                  />
                  <FieldError id={id("contactPhone-error")} message={fieldErrors.contactPhone} />
                </div>
              </div>
              <FieldError id={id("contact-error")} message={contactGroupError} />
            </fieldset>
          ) : null}
        </CardContent>

        <CardFooter className="flex-col items-stretch gap-3 py-4 sm:flex-row sm:items-center sm:justify-between">
          <p className="text-sm text-muted">
            已有账号？
            <Link
              href="/login"
              className={cn("ml-1 rounded font-medium text-iris hover:text-brand hover:underline", focusRingClass)}
            >
              直接登录
            </Link>
          </p>
          <Button type="submit" size="lg" loading={submitting} loadingText="注册中…" className="sm:min-w-44">
            {isSeller ? "注册并进入卖家工作台" : "注册并进入市场"}
            {submitting ? null : <ArrowRight aria-hidden="true" />}
          </Button>
        </CardFooter>
      </form>
    </Card>
  );
}
