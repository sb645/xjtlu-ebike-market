import { NextResponse, type NextRequest } from "next/server";
import type { ZodError, ZodTypeAny, z } from "zod";
import {
  ApiError,
  forbidden,
  unauthorized,
  unprocessable,
  unsupportedMediaType,
  type FieldErrors,
} from "@/lib/api/errors";
import { getSessionFromRequest, type SessionContext } from "@/lib/auth/session";

export type ApiAuthMode = "required" | "optional" | "none";
export type ApiContentTypeMode = "json" | "multipart" | "any";

export interface WithApiOptions<
  TBody extends ZodTypeAny | undefined = undefined,
  TQuery extends ZodTypeAny | undefined = undefined,
> {
  auth?: ApiAuthMode;
  contentType?: ApiContentTypeMode;
  bodySchema?: TBody;
  querySchema?: TQuery;
  skipCsrf?: boolean;
}

export interface ApiContext<
  TBody extends ZodTypeAny | undefined = undefined,
  TQuery extends ZodTypeAny | undefined = undefined,
  TParams extends Record<string, string> = Record<string, string>,
> {
  req: NextRequest;
  session: SessionContext | null;
  body: TBody extends ZodTypeAny ? z.infer<TBody> : undefined;
  query: TQuery extends ZodTypeAny ? z.infer<TQuery> : undefined;
  params: TParams;
}

function flattenZodErrors(error: ZodError): FieldErrors {
  const flattened = error.flatten();
  const fieldErrors: FieldErrors = {};
  for (const [key, messages] of Object.entries(flattened.fieldErrors)) {
    if (Array.isArray(messages) && messages.length > 0) {
      fieldErrors[key] = messages.filter((m): m is string => typeof m === "string");
    }
  }
  if (flattened.formErrors.length > 0) {
    fieldErrors._form = flattened.formErrors;
  }
  return fieldErrors;
}

/** Enforce same-origin Origin vs Host check on all state-mutating HTTP methods. */
function assertSameOriginCsrf(req: NextRequest): void {
  const method = req.method.toUpperCase();
  if (method === "GET" || method === "HEAD" || method === "OPTIONS") {
    return;
  }

  const originHeader = req.headers.get("origin");
  if (!originHeader) {
    throw forbidden("CSRF 校验失败：缺少 Origin 请求头");
  }

  let originHost: string;
  try {
    originHost = new URL(originHeader).host.toLowerCase();
  } catch {
    throw forbidden("CSRF 校验失败：非法 Origin 请求头");
  }

  const forwardedHost = req.headers
    .get("x-forwarded-host")
    ?.split(",")[0]
    ?.trim()
    .toLowerCase();
  const hostHeader = req.headers.get("host")?.trim().toLowerCase();

  const allowedHosts = new Set<string>(
    [forwardedHost, hostHeader].filter((h): h is string => Boolean(h)),
  );

  if (allowedHosts.size === 0 || !allowedHosts.has(originHost)) {
    throw forbidden("CSRF 校验失败：请求来源与站点域名不匹配");
  }
}

/**
 * Unified thin REST Route Handler wrapper.
 * Handles CSRF check, Content-Type enforcement, DB session lookup, Zod validation,
 * and standardized JSON error responses.
 */
export function withApi<
  TBody extends ZodTypeAny | undefined = undefined,
  TQuery extends ZodTypeAny | undefined = undefined,
  TParams extends Record<string, string> = Record<string, string>,
>(
  options: WithApiOptions<TBody, TQuery>,
  handler: (
    ctx: ApiContext<TBody, TQuery, TParams>,
  ) => Promise<Response> | Response,
) {
  return async (
    req: NextRequest,
    routeContext?: { params?: Promise<TParams> },
  ): Promise<Response> => {
    try {
      const method = req.method.toUpperCase();
      if (!options.skipCsrf) {
        assertSameOriginCsrf(req);
      }

      const isMutation = method !== "GET" && method !== "HEAD" && method !== "OPTIONS";
      const contentTypeMode = options.contentType ?? (isMutation ? "json" : "any");

      if (isMutation && contentTypeMode === "json") {
        const contentType = req.headers.get("content-type")?.toLowerCase() ?? "";
        if (!contentType.includes("application/json")) {
          throw unsupportedMediaType("请求头 Content-Type 必须为 application/json");
        }
      } else if (isMutation && contentTypeMode === "multipart") {
        const contentType = req.headers.get("content-type")?.toLowerCase() ?? "";
        if (!contentType.includes("multipart/form-data")) {
          throw unsupportedMediaType("文件上传必须使用 multipart/form-data");
        }
      }

      const authMode = options.auth ?? "required";
      let session: SessionContext | null = null;
      if (authMode !== "none") {
        session = await getSessionFromRequest(req);
        if (authMode === "required" && !session) {
          throw unauthorized();
        }
      }

      let parsedQuery: unknown = undefined;
      if (options.querySchema) {
        const rawQuery = Object.fromEntries(req.nextUrl.searchParams.entries());
        const result = options.querySchema.safeParse(rawQuery);
        if (!result.success) {
          throw unprocessable("查询参数校验失败", flattenZodErrors(result.error));
        }
        parsedQuery = result.data;
      }

      let parsedBody: unknown = undefined;
      if (options.bodySchema) {
        let rawJson: unknown;
        try {
          rawJson = await req.json();
        } catch {
          throw unprocessable("请求体不是合法的 JSON 格式");
        }
        const result = options.bodySchema.safeParse(rawJson);
        if (!result.success) {
          throw unprocessable(
            "提交的数据格式有误，请检查表单提示",
            flattenZodErrors(result.error),
          );
        }
        parsedBody = result.data;
      }

      const params = routeContext?.params
        ? await routeContext.params
        : ({} as TParams);

      return await handler({
        req,
        session,
        body: parsedBody as TBody extends ZodTypeAny ? z.infer<TBody> : undefined,
        query: parsedQuery as TQuery extends ZodTypeAny ? z.infer<TQuery> : undefined,
        params,
      });
    } catch (error) {
      if (error instanceof ApiError) {
        return NextResponse.json(
          {
            error: {
              code: error.code,
              message: error.message,
              ...(error.fieldErrors ? { fieldErrors: error.fieldErrors } : {}),
            },
          },
          { status: error.status },
        );
      }

      console.error("[withApi] Unhandled API error:", error);
      return NextResponse.json(
        {
          error: {
            code: "INTERNAL_ERROR",
            message: "服务器开小差了，请稍后重试",
          },
        },
        { status: 500 },
      );
    }
  };
}
