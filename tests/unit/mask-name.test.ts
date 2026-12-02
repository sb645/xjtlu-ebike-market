import { describe, expect, it } from "vitest";
import { maskDisplayName } from "@/lib/utils";

describe("maskDisplayName", () => {
  it("masks personal names while preserving allowlisted role tags", () => {
    expect(maskDisplayName("周明（教职工）")).toBe("周**（教职工）");
    expect(maskDisplayName("周明 (教职工)")).toBe("周**(教职工)");
    expect(maskDisplayName("陈思远（本科生）")).toBe("陈**（本科生）");
    expect(maskDisplayName("李四 ( 校友 )")).toBe("李**(校友)");
  });

  it("drops unallowlisted parenthetical text to avoid leaking contact info or full names", () => {
    expect(maskDisplayName("张三（微信13812345678）")).toBe("张**");
    expect(maskDisplayName("（张三）")).toBe("**");
    expect(maskDisplayName("(abc)")).toBe("**");
  });

  it("masks multi-character names to first character + mask and hides single-char names", () => {
    expect(maskDisplayName("陈思远")).toBe("陈**");
    expect(maskDisplayName("王一诺")).toBe("王**");
    expect(maskDisplayName("Alex Chen")).toBe("A**");
    expect(maskDisplayName("李")).toBe("**");
  });

  it("handles empty or tag-only inputs safely", () => {
    expect(maskDisplayName("")).toBe("**");
    expect(maskDisplayName("   ")).toBe("**");
    expect(maskDisplayName("（教职工）")).toBe("**（教职工）");
  });
});
