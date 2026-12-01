import { NextRequest } from "next/server";
import { describe, expect, it } from "vitest";
import { POST as loginPost } from "@/app/api/v1/auth/login/route";
import { POST as logoutPost } from "@/app/api/v1/auth/logout/route";
import { POST as switchRolePost } from "@/app/api/v1/auth/switch-role/route";
import { POST as enableSellerPost } from "@/app/api/v1/auth/enable-seller/route";

function makeRequest(
  path: string,
  opts: {
    origin?: string | null;
    host?: string;
    contentType?: string | null;
    body?: string;
  } = {},
): NextRequest {
  const headers = new Headers();
  headers.set("host", opts.host ?? "localhost:3000");
  if (opts.origin !== null) {
    headers.set("origin", opts.origin ?? "http://localhost:3000");
  }
  if (opts.contentType !== null) {
    headers.set("content-type", opts.contentType ?? "application/json");
  }

  return new NextRequest(`http://localhost:3000${path}`, {
    method: "POST",
    headers,
    body: opts.body ?? "{}",
  });
}

describe("withApi CSRF, Content-Type, and 401 auth gates", () => {
  it("rejects POST requests missing Origin or with cross-origin Origin (403)", async () => {
    const missingOrigin = await loginPost(
      makeRequest("/api/v1/auth/login", { origin: null }),
    );
    expect(missingOrigin.status).toBe(403);

    const mismatchedOrigin = await loginPost(
      makeRequest("/api/v1/auth/login", { origin: "https://evil.example.com" }),
    );
    expect(mismatchedOrigin.status).toBe(403);
  });

  it("rejects non-JSON Content-Type on JSON mutation routes (415)", async () => {
    const res = await loginPost(
      makeRequest("/api/v1/auth/login", {
        contentType: "text/plain",
        body: "plain text",
      }),
    );
    expect(res.status).toBe(415);
  });

  it("rejects unauthenticated calls across all protected auth write routes with 401", async () => {
    const protectedRoutes: Array<{
      name: string;
      path: string;
      handler: (req: NextRequest) => Promise<Response>;
      body: string;
    }> = [
      {
        name: "logout",
        path: "/api/v1/auth/logout",
        handler: logoutPost,
        body: "{}",
      },
      {
        name: "switch-role",
        path: "/api/v1/auth/switch-role",
        handler: switchRolePost,
        body: JSON.stringify({ targetRole: "SELLER" }),
      },
      {
        name: "enable-seller",
        path: "/api/v1/auth/enable-seller",
        handler: enableSellerPost,
        body: JSON.stringify({ contactWechat: "test_wechat" }),
      },
    ];

    for (const route of protectedRoutes) {
      const res = await route.handler(makeRequest(route.path, { body: route.body }));
      expect(res.status, `${route.name} should return 401`).toBe(401);
      const payload = (await res.json()) as { error?: { code?: string } };
      expect(payload.error?.code).toBe("UNAUTHORIZED");
    }
  });
});
