import { describe, expect, it } from "vitest";
import {
  tooltipFootnote,
  tooltipRow,
  tooltipTitle,
} from "@/components/analytics/PublicInsightsCharts";
import { escapeHtml } from "@/lib/utils";

describe("escapeHtml & chart tooltip sanitization", () => {
  it("escapes all HTML metacharacters cleanly", () => {
    const payload = `<img src=x onerror="alert('xss')">&`;
    expect(escapeHtml(payload)).toBe(
      "&lt;img src=x onerror=&quot;alert(&#39;xss&#39;)&quot;&gt;&amp;",
    );
  });

  it("escapes untrusted XSS payloads in tooltip title, row, and footnote", () => {
    const xss = `<img src=x onerror=alert(1)><script>alert("hi")</script>`;
    const titleHtml = tooltipTitle(xss);
    const rowHtml = tooltipRow("#010544", xss, `<b>¥1,200</b>`);
    const footHtml = tooltipFootnote(`来源: ${xss}`);

    for (const html of [titleHtml, rowHtml, footHtml]) {
      expect(html).not.toContain("<img");
      expect(html).not.toContain("<script");
      expect(html).not.toContain("<b>");
      expect(html).toContain("&lt;img");
    }
  });

  it("allows safe hex and rgb/rgba colors while blocking CSS injection", () => {
    expect(tooltipRow("#0d9488", "标签", "12")).toContain("background:#0d9488");
    expect(tooltipRow("rgba(13,148,136,0.5)", "标签", "12")).toContain(
      "background:rgba(13,148,136,0.5)",
    );

    const injected = tooltipRow(
      "red;background-image:url(javascript:alert(1))",
      "品牌",
      "¥999",
    );
    expect(injected).not.toContain("javascript:");
    expect(injected).not.toContain("background-image");
    expect(injected).toContain("background:#4e5370");
  });
});
