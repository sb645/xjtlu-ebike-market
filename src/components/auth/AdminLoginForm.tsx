"use client";

import { ArrowRight, CircleAlert, KeyRound, LockKeyhole, Mail } from "lucide-react";
import { useRouter } from "next/navigation";
import { useId, useState, type FormEvent } from "react";
import { Button, FieldError, focusRingClass, Input, Label } from "@/components/ui";
import { ApiClientError, apiFetch } from "@/lib/api/client";
import { cn } from "@/lib/utils";

export interface AdminDemoConfig {
  email: string;
  label: string;
  password: string;
}

export interface AdminLoginFormProps {
  /** Only provided by the server when `DEMO_MODE=true`. */
  demo?: AdminDemoConfig | null;
}

interface AdminLoginResponse {
  user: { id: string; name: string };
  activeRole: "ADMIN";
}

type FieldErrors = Record<string, string[]>;

export function AdminLoginForm({ demo = null }: AdminLoginFormProps) {
  const router = useRouter();
  const baseId = useId();
  const id = (suffix: string) => `${baseId}-${suffix}`;

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const [fieldErrors, setFieldErrors] = useState<FieldErrors>({});

  function fillDemo() {
    if (!demo) return;
    setEmail(demo.email);
    setPassword(demo.password);
    setFieldErrors({});
    setFormError(null);
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const errors: FieldErrors = {};
    if (!email.trim()) errors.email = ["请输入管理员邮箱"];
    if (!password) errors.password = ["请输入密码"];
    setFieldErrors(errors);
    setFormError(null);
    if (Object.keys(errors).length > 0) return;

    setSubmitting(true);
    try {
      await apiFetch<AdminLoginResponse>("/api/v1/auth/admin-login", {
        method: "POST",
        body: { email: email.trim(), password },
        redirectOnUnauthorized: false,
      });
      router.push("/admin/dashboard");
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
  const demoFilled = demo !== null && email === demo.email && password === demo.password;

  return (
    <form noValidate onSubmit={handleSubmit} className="flex flex-col gap-4">
      {formError ? (
        <div
          role="alert"
          className="flex items-start gap-2 rounded-xl border border-danger/20 bg-danger/8 px-3 py-2.5 text-sm text-danger"
        >
          <CircleAlert aria-hidden="true" className="mt-0.5 size-4 shrink-0" />
          <span>{formError}</span>
        </div>
      ) : null}

      <div className="flex flex-col gap-1.5">
        <Label htmlFor={id("email")} required>
          管理员邮箱
        </Label>
        <div className="relative">
          <Mail
            aria-hidden="true"
            className="pointer-events-none absolute top-1/2 left-3.5 size-4 -translate-y-1/2 text-muted/70"
          />
          <Input
            id={id("email")}
            type="email"
            autoComplete="username"
            inputMode="email"
            placeholder="admin@xjtlu.edu.cn"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            required
            aria-invalid={emailErr ? true : undefined}
            aria-describedby={emailErr ? id("email-error") : undefined}
            className="h-11 pl-10"
          />
        </div>
        <FieldError id={id("email-error")} message={emailErr} />
      </div>

      <div className="flex flex-col gap-1.5">
        <Label htmlFor={id("password")} required>
          密码
        </Label>
        <div className="relative">
          <LockKeyhole
            aria-hidden="true"
            className="pointer-events-none absolute top-1/2 left-3.5 size-4 -translate-y-1/2 text-muted/70"
          />
          <Input
            id={id("password")}
            type="password"
            autoComplete="current-password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            required
            aria-invalid={passwordErr ? true : undefined}
            aria-describedby={passwordErr ? id("password-error") : undefined}
            className="h-11 pl-10"
          />
        </div>
        <FieldError id={id("password-error")} message={passwordErr} />
      </div>

      <Button type="submit" size="lg" className="mt-1 w-full" loading={submitting} loadingText="验证中…">
        登录管理后台
        <ArrowRight aria-hidden="true" />
      </Button>

      {demo ? (
        <button
          type="button"
          onClick={fillDemo}
          aria-pressed={demoFilled}
          className={cn(
            "group flex items-center gap-3 rounded-xl border border-dashed px-3 py-2.5 text-left transition-[border-color,background-color,box-shadow,transform] duration-200 active:scale-[0.98]",
            demoFilled
              ? "border-amber-500/50 bg-amber-500/[0.07] shadow-[0_8px_20px_-12px_rgba(217,119,6,0.55)]"
              : "border-border bg-canvas hover:border-amber-500/40 hover:bg-amber-500/[0.05]",
            focusRingClass,
          )}
        >
          <span
            aria-hidden="true"
            className="inline-flex size-8 shrink-0 items-center justify-center rounded-lg bg-gradient-to-br from-[#010544] to-[#1e2a8a] text-amber-300 shadow-[0_4px_10px_-4px_rgba(1,5,68,0.5)] ring-1 ring-amber-400/30"
          >
            <KeyRound className="size-4" />
          </span>
          <span className="min-w-0 flex-1">
            <span className="block text-xs font-medium text-ink">
              考核演示：一键填充{demo.label}
            </span>
            <span className="block truncate text-xs text-muted">{demo.email}</span>
          </span>
        </button>
      ) : null}
    </form>
  );
}
