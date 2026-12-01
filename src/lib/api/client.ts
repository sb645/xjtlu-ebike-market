import type { ApiErrorBody, FieldErrors } from "@/lib/api/errors";
import { sanitizeNextPath } from "@/lib/auth/next-path";

export class ApiClientError extends Error {
  readonly status: number;
  readonly code: string;
  readonly fieldErrors?: FieldErrors;

  constructor(
    status: number,
    code: string,
    message: string,
    fieldErrors?: FieldErrors,
  ) {
    super(message);
    this.name = "ApiClientError";
    this.status = status;
    this.code = code;
    this.fieldErrors = fieldErrors;
  }
}

export interface ApiFetchOptions extends Omit<RequestInit, "body"> {
  body?: unknown;
  redirectOnUnauthorized?: boolean;
}

/**
 * Shared client-side fetch helper for `/api/v1/*`.
 * Automatically sets JSON headers, parses `{ error: { code, message, fieldErrors } }`,
 * and optionally redirects to `/login?next=<safePath>` on HTTP 401.
 */
export async function apiFetch<TResponse>(
  url: string,
  options: ApiFetchOptions = {},
): Promise<TResponse> {
  const { body, headers, redirectOnUnauthorized = true, ...rest } = options;
  const isFormData = typeof FormData !== "undefined" && body instanceof FormData;
  const method = (rest.method ?? "GET").toUpperCase();
  const isMutation = method !== "GET" && method !== "HEAD" && method !== "OPTIONS";

  const finalHeaders = new Headers(headers);
  if (!isFormData && isMutation && !finalHeaders.has("Content-Type")) {
    finalHeaders.set("Content-Type", "application/json");
  }

  let serializedBody: BodyInit | undefined;
  if (isFormData) {
    serializedBody = body as FormData;
  } else if (body !== undefined) {
    serializedBody = JSON.stringify(body);
  } else if (isMutation) {
    serializedBody = "{}";
  }

  const response = await fetch(url, {
    ...rest,
    method,
    headers: finalHeaders,
    body: serializedBody,
    credentials: "same-origin",
  });

  if (response.status === 204) {
    return undefined as TResponse;
  }

  const contentType = response.headers.get("content-type") ?? "";
  const isJson = contentType.includes("application/json");
  const payload = isJson ? await response.json() : null;

  if (!response.ok) {
    if (
      response.status === 401 &&
      redirectOnUnauthorized &&
      typeof window !== "undefined"
    ) {
      const current = `${window.location.pathname}${window.location.search}`;
      const safeNext = sanitizeNextPath(current, "/");
      window.location.assign(`/login?next=${encodeURIComponent(safeNext)}`);
    }

    const errBody = payload as ApiErrorBody | null;
    throw new ApiClientError(
      response.status,
      errBody?.error?.code ?? "REQUEST_FAILED",
      errBody?.error?.message ?? `请求失败（HTTP ${response.status}）`,
      errBody?.error?.fieldErrors,
    );
  }

  return payload as TResponse;
}
