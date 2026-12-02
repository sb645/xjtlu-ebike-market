import { mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { expect, test as base, type BrowserContext, type Locator, type Page } from "@playwright/test";

const password = "Xjtlu2026!";
const campusAccounts = {
  买家: "buyer@student.xjtlu.edu.cn",
  卖家: "seller@student.xjtlu.edu.cn",
};
const sellerContact = /siyuan_xjtlu|13812345601/;
const pickupLandmark = "文星广场东北角车棚";
const vehiclePathPattern = /\/vehicles\/[^/?#]+$/;
const exifMarker = Buffer.from("GPS_TEST_SECRET");

function watchPageErrors(context: BrowserContext) {
  context.on("page", (page) => {
    page.on("pageerror", (error) => {
      throw new Error(`Uncaught browser error on ${page.url()}: ${error.stack ?? error.message}`);
    });
    page.on("console", (message) => {
      if (message.type() === "error") {
        throw new Error(`Browser console error on ${page.url()}: ${message.text()}`);
      }
    });
    page.on("response", (response) => {
      if (response.status() >= 500 && new URL(response.url()).pathname.startsWith("/api/v1/")) {
        throw new Error(`API HTTP ${response.status()}: ${response.request().method()} ${response.url()}`);
      }
    });
  });
}

const test = base.extend<{ newContext: () => Promise<BrowserContext> }>({
  context: async ({ context }, runWithContext) => {
    watchPageErrors(context);
    await runWithContext(context);
  },
  newContext: async ({ browser, baseURL }, runWithContextFactory) => {
    const contexts: BrowserContext[] = [];
    try {
      await runWithContextFactory(async () => {
        const context = await browser.newContext({ baseURL });
        contexts.push(context);
        watchPageErrors(context);
        return context;
      });
    } finally {
      await Promise.all(contexts.map((context) => context.close()));
    }
  },
});

function cardWithHeading(container: Page | Locator, heading: string) {
  return container.locator('[data-slot="card"]').filter({
    has: container.getByRole("heading", { name: heading, exact: true }),
  });
}

function reservationCard(page: Page, title: string) {
  return page.getByRole("tabpanel").getByRole("listitem").filter({
    has: page.getByRole("link", { name: title }),
  });
}

async function expectRenderedCharts(container: Page | Locator, minimum: number) {
  const canvases = container.locator("canvas");
  await expect(canvases.nth(minimum - 1)).toBeVisible();
  for (const canvas of await canvases.all()) {
    await expect.poll(async () => {
      const bounds = await canvas.boundingBox();
      return bounds ? Math.min(bounds.width, bounds.height) : 0;
    }, { message: "ECharts canvas width and height must both exceed 50px" }).toBeGreaterThan(50);
  }
}

async function expectLoadedImage(image: Locator) {
  await expect(image).toBeVisible();
  await image.scrollIntoViewIfNeeded();
  await expect.poll(() => image.evaluate((element: HTMLImageElement) => element.naturalWidth))
    .toBeGreaterThan(0);
}

async function loginCampus(page: Page, role: keyof typeof campusAccounts) {
  await page.goto("/login");
  await page.getByRole("tab", { name: `${role}登录`, exact: true }).click();
  const form = page.getByRole("tabpanel", { name: `${role}登录`, exact: true });
  await form.getByRole("textbox", { name: "邮箱", exact: true }).fill(campusAccounts[role]);
  await form.getByLabel("密码").fill(password);
  await form.getByRole("button", { name: `以${role}身份登录`, exact: true }).click();
  await expect(page).toHaveURL((url) => url.pathname === (role === "卖家" ? "/seller" : "/"));
  await expect(page.getByRole("banner").getByText(`${role}视角`, { exact: true }).first()).toBeVisible();
}

async function uploadExifFixture(page: Page) {
  const seed = await readFile("public/seed-images/ebike-01.jpg");
  expect([...seed.subarray(0, 2)]).toEqual([0xff, 0xd8]);

  const payload = Buffer.concat([Buffer.from("Exif\0\0"), exifMarker]);
  const app1 = Buffer.from([0xff, 0xe1, 0, 0]);
  app1.writeUInt16BE(payload.length + 2, 2); // The JPEG length field includes its own two bytes.
  const jpeg = Buffer.concat([seed.subarray(0, 2), app1, payload, seed.subarray(2)]);

  const directory = await mkdtemp(join(tmpdir(), "ebike-e2e-"));
  try {
    const photo = join(directory, "gps-metadata.jpg");
    await writeFile(photo, jpeg);
    const [upload, servedImage] = await Promise.all([
      page.waitForResponse((response) =>
        new URL(response.url()).pathname === "/api/v1/uploads" && response.request().method() === "POST"
      ),
      page.waitForResponse((response) => new URL(response.url()).pathname.startsWith("/api/v1/images/")),
      page.locator('input[type="file"]').setInputFiles(photo),
    ]);

    expect(upload.status()).toBe(201);
    expect(servedImage.ok()).toBe(true);
    const storedJpeg = await servedImage.body();
    expect([...storedJpeg.subarray(0, 2)]).toEqual([0xff, 0xd8]);
    expect(storedJpeg.includes(exifMarker)).toBe(false);
    const thumbnail = page.locator('img[src^="/api/v1/images/"]');
    await expectLoadedImage(thumbnail);
    expect(await thumbnail.evaluate((image: HTMLImageElement) =>
      Math.max(image.naturalWidth, image.naturalHeight)
    )).toBeLessThanOrEqual(1200);
    await expect(thumbnail).toHaveAttribute("src", new URL(servedImage.url()).pathname);
  } finally {
    await rm(directory, { recursive: true, force: true });
  }
}

test.describe.serial("校园二手电动车平台四条验收路径", () => {
  test("Path 1 — 市场大厅浏览、筛选、详情价格分布与隐私边界及移动端响应式", async ({ page }) => {
    await page.goto("/");
    const listings = page.getByRole("region", { name: "在售车辆", exact: true });
    const cards = listings.getByRole("link").filter({ has: page.getByRole("heading", { level: 3 }) });
    const seedImages = page.locator('img[src^="/seed-images/ebike-"]');

    await expect(cards.first().getByRole("heading")).toBeVisible();
    await expectLoadedImage(listings.locator('img[src^="/seed-images/ebike-"]').first());

    const filters = page.getByRole("region", { name: "筛选与排序" });
    await filters.getByRole("combobox", { name: "品牌", exact: true }).selectOption("九号");
    await expect(page).toHaveURL((url) => url.searchParams.get("brand") === "九号");
    await expect(filters.getByRole("button", { name: "移除筛选：品牌：九号" })).toBeVisible();
    await expect(cards.first()).toBeVisible();
    const brands = cards.locator("h3 + p");
    await expect(brands).toHaveText(Array.from({ length: await cards.count() }, () => /^九号 .* · 车龄/));

    const seededF90M = cards.filter({
      has: page.getByRole("heading", { name: /^九号 F90M 锂电智能款/ }),
    }).filter({ has: seedImages });
    await expect(seededF90M.getByText("在售中", { exact: true })).toBeVisible();
    const title = await seededF90M.getByRole("heading").innerText();
    await seededF90M.click();
    await expect(page).toHaveURL(vehiclePathPattern);
    await expect(page.getByRole("heading", { name: title, level: 1, exact: true })).toBeVisible();
    const pricePosition = cardWithHeading(page, "同类车价格位置");
    await expectRenderedCharts(pricePosition.getByRole("img", { name: /^价格位置图/ }), 1);
    await expect(page.locator("body")).not.toContainText(sellerContact);

    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto("/");
    await expect(cards.first()).toBeVisible();
    await expect.poll(() => page.evaluate(() => document.documentElement.scrollWidth))
      .toBeLessThanOrEqual(395);
  });

  test("Path 2 — 卖家看板、去 EXIF 图片压缩上传与实时定价发布 → 买家收藏预约 → 卖家接受锁车解锁 → 买家确认成交并重新锁定联系方式", async ({
    context: sellerContext, newContext,
  }) => {
    const buyerContext = await newContext();
    const [seller, buyer] = await Promise.all([sellerContext.newPage(), buyerContext.newPage()]);
    const title = `E2E 测试九号 F90M ${Date.now()}`;

    const vehiclePath = await test.step("卖家查看经营数据并发布实拍车辆", async () => {
      await loginCampus(seller, "卖家");
      await seller.goto("/seller/dashboard");
      await expect(seller.getByRole("heading", { name: "我的经营数据" })).toBeVisible();
      const kpis = seller.getByRole("region", { name: "经营核心指标" });
      await expect(kpis.getByText("在售车辆 / 总挂牌", { exact: true })).toBeVisible();
      await expect(kpis.getByText(/^\d[\d,]* \/ \d[\d,]*$/)).toBeVisible();
      await expect(kpis.getByText("累计撮合成交额", { exact: true })).toBeVisible();
      await expect(kpis.getByText(/^¥[\d,]+$/)).toBeVisible();
      await expectRenderedCharts(seller, 1);

      await seller.goto("/seller/new");
      const form = seller.locator("form").filter({
        has: seller.getByRole("button", { name: "发布车辆", exact: true }),
      });
      await form.getByRole("textbox", { name: "品牌", exact: true }).fill("九号");
      await form.getByLabel(/^车型/).fill("F90M");
      const fields = {
        标题: title,
        "购入原价（元）": "3800",
        "挂牌价（元）": "2450",
        购入年份: "2025",
        "车龄（月）": "10",
        "电池健康度（%）": "92",
        "实测续航（km）": "80",
      };
      for (const [label, value] of Object.entries(fields)) {
        await form.getByLabel(label).fill(value);
      }
      await form.getByRole("combobox", { name: "苏州牌照类型" }).selectOption("GREEN_PLATE");
      await form.getByRole("combobox", { name: "常用交割校区" }).selectOption("WENXING_WENCUI");
      await form.getByLabel("交割地标").fill(pickupLandmark);
      await form.getByLabel("详细车况说明").fill("平时文星与中心楼通勤使用，无涉水无事故，校内当面验车交割。");

      await uploadExifFixture(seller);
      const pricing = cardWithHeading(seller, "实时定价建议");
      await expect(pricing.getByText("同类中位价", { exact: true }).locator("xpath=following-sibling::dd"))
        .toHaveText(/^¥[\d,]+$/);
      await expect(pricing.getByRole("img", { name: /参考中位价 ¥[\d,]+/ })).toBeVisible();
      await form.getByRole("button", { name: "发布车辆", exact: true }).click();
      await expect(seller).toHaveURL(vehiclePathPattern);
      await expect(seller.getByRole("heading", { name: title, level: 1, exact: true })).toBeVisible();
      return new URL(seller.url()).pathname;
    });

    await test.step("买家收藏并发起预约，联系方式仍隐藏", async () => {
      await loginCampus(buyer, "买家");
      await buyer.goto(vehiclePath);
      await expect(buyer.getByRole("heading", { name: title, level: 1, exact: true })).toBeVisible();
      await expect(buyer.locator("body")).not.toContainText(sellerContact);
      const favorite = buyer.getByRole("button", { name: /^收藏\s*·\s*0 人收藏$/ });
      await expect(favorite).toHaveAttribute("aria-pressed", "false");
      await favorite.click();
      const favorited = buyer.getByRole("button", { name: /^已收藏\s*·\s*1 人收藏$/ });
      await expect(favorited).toHaveAttribute("aria-pressed", "true");
      await buyer.reload();
      await expect(favorited).toHaveAttribute("aria-pressed", "true");

      await buyer.getByRole("button", { name: "发起预约看车", exact: true }).click();
      await buyer.getByLabel("约定交割地标").fill(pickupLandmark);
      await buyer.getByLabel("给卖家留言（可选）").fill("请带上充电器，我想在现场试骑验车。");
      await buyer.getByRole("button", { name: "提交预约", exact: true }).click();
      await expect(buyer.getByText(/^(预约已提交，等待卖家确认|待卖家确认)$/)).toBeVisible();
      await expect(buyer.locator("body")).not.toContainText(sellerContact);

      await buyer.goto("/reservations");
      const pending = reservationCard(buyer, title);
      await expect(pending.getByText("待卖家确认", { exact: true })).toBeVisible();
      await expect(pending).not.toContainText(sellerContact);
    });

    await test.step("卖家接受预约、锁车并解锁买家联系方式", async () => {
      await seller.goto("/seller");
      await seller.getByRole("tab", { name: /^收到的预约/ }).click();
      const pending = reservationCard(seller, title);
      await expect(pending.getByText("待卖家确认", { exact: true })).toBeVisible();
      await pending.getByRole("button", { name: "接受预约并锁车", exact: true }).click();
      await expect(pending.getByText("已接受（待验车）", { exact: true })).toBeVisible();
      await expect(pending.getByText("已预订", { exact: true })).toBeVisible();
      await expect(pending.getByText("yinuo_w", { exact: true })).toBeVisible();
      await expect(pending.getByText("13812345611", { exact: true })).toBeVisible();
    });

    await test.step("买家查看已解锁联系方式，确认交割后重新隐藏", async () => {
      await buyer.goto("/reservations");
      const accepted = reservationCard(buyer, title);
      await expect(accepted.getByText("已接受（待验车）", { exact: true })).toBeVisible();
      await expect(accepted.getByText("siyuan_xjtlu", { exact: true })).toBeVisible();
      await expect(accepted.getByText("13812345601", { exact: true })).toBeVisible();
      await accepted.getByRole("spinbutton", { name: "线下已验车？填写实际成交价（元）" }).fill("2450");
      await accepted.getByRole("button", { name: "确认成交", exact: true }).click();
      await expect(accepted.getByText("已完成交割", { exact: true })).toBeVisible();
      await expect(accepted).not.toContainText(sellerContact);

      await buyer.goto(vehiclePath);
      const summary = cardWithHeading(buyer, title);
      await expect(summary.getByText("已成交", { exact: true })).toBeVisible();
      await expect(buyer.locator("body")).not.toContainText(sellerContact);
    });
  });

  test("Path 3 — 公开行情图表、买家 403 边界、管理员大盘 ECharts、异常审核与带 UTF-8 BOM CSV 下载", async ({
    page, newContext,
  }) => {
    await page.goto("/market/insights");
    await expectRenderedCharts(page.getByRole("region", { name: "行情图表" }), 2);

    const buyer = await (await newContext()).newPage();
    await loginCampus(buyer, "买家");
    await buyer.goto("/admin/dashboard");
    const boundary = cardWithHeading(buyer, "当前身份无权查看全站数据大盘");
    await expect(boundary.getByText("HTTP 403 · 权限受限", { exact: true })).toBeVisible();

    const admin = await (await newContext()).newPage();
    await admin.goto("/admin/login");
    await admin.getByRole("textbox", { name: "管理员邮箱", exact: true }).fill("admin@xjtlu.edu.cn");
    await admin.getByLabel("密码").fill(password);
    await admin.getByRole("button", { name: "登录管理后台", exact: true }).click();
    await expect(admin).toHaveURL((url) => url.pathname === "/admin/dashboard");
    await expect(admin.getByRole("heading", { name: "全站数据大盘" })).toBeVisible();
    await expectRenderedCharts(admin.getByRole("region", { name: "核心图表" }), 5);

    const range = admin.getByRole("radio", { name: "近 6 个月", exact: true });
    await range.click();
    await expect(range).toBeChecked();
    await expect(admin.getByText(/^统计口径：近 6 个月/)).toBeVisible();
    await expect(admin.getByRole("tabpanel", { name: "数据大盘" })).not.toHaveAttribute("aria-busy", "true");

    const anomalies = cardWithHeading(admin, "异常定价待核查预警");
    const pendingCount = anomalies.getByText(/^\d+ 条$/);
    await expect(pendingCount).toHaveText(/^[1-9]\d* 条$/);
    const beforeCount = Number.parseInt(await pendingCount.innerText(), 10);
    const firstPendingRow = anomalies.getByRole("row").filter({
      has: admin.getByRole("button", { name: "通过上架", exact: true }),
    }).first();
    const vehicleHref = await firstPendingRow.getByRole("link", { name: "查看详情" }).getAttribute("href");
    expect(vehicleHref).toMatch(vehiclePathPattern);
    await firstPendingRow.getByRole("button", { name: "通过上架", exact: true }).click();
    await expect(pendingCount).toHaveText(`${beforeCount - 1} 条`);

    await admin.getByRole("tab", { name: "审计日志", exact: true }).click();
    const audit = admin.getByRole("tabpanel", { name: "审计日志", exact: true });
    const approval = audit.getByRole("row").filter({
      hasText: `Vehicle:${vehicleHref!.split("/").pop()}`,
    }).filter({ has: admin.getByText("ADMIN_APPROVE_VEHICLE", { exact: true }) });
    await expect(approval).toBeVisible();

    const [download] = await Promise.all([
      admin.waitForEvent("download"),
      admin.getByRole("button", { name: "导出车辆 CSV", exact: true }).first().click(),
    ]);
    expect(download.suggestedFilename()).toMatch(/\.csv$/i);
    const file = await download.path();
    const csv = await readFile(file);
    expect([...csv.subarray(0, 3)]).toEqual([0xef, 0xbb, 0xbf]);
    expect(csv.toString("utf8")).not.toMatch(sellerContact);
  });

  test("Path 4 — 视角硬隔离边界与顶部/卡片一键切换视角", async ({ page }) => {
    await loginCampus(page, "卖家");
    await page.goto("/reservations");
    const boundary = cardWithHeading(page, "当前为卖家视角");
    await expect(boundary).toBeVisible();
    await expect(page.getByRole("heading", { name: "我的预约与收藏" })).toHaveCount(0);

    await boundary.getByRole("button", { name: "切换为买家视角", exact: true }).click();
    await expect(page).toHaveURL((url) => url.pathname === "/reservations");
    await expect(page.getByRole("heading", { name: "我的预约与收藏" })).toBeVisible();
    await expect(page.getByRole("tab", { name: /^我的预约/, selected: true })).toBeVisible();

    const header = page.getByRole("banner");
    await expect(header.getByText("买家视角", { exact: true }).first()).toBeVisible();
    await expect(header.getByRole("link", { name: "我的预约", exact: true })).toBeVisible();

    await header.getByRole("button", { name: "切换为卖家视角", exact: true }).click();
    await expect(page).toHaveURL((url) => url.pathname === "/seller");
    await expect(header.getByText("卖家视角", { exact: true }).first()).toBeVisible();
    await header.getByRole("button", { name: "切换为买家视角", exact: true }).click();
    await expect(page).toHaveURL((url) => url.pathname === "/");
    await expect(header.getByText("买家视角", { exact: true }).first()).toBeVisible();
  });
});
