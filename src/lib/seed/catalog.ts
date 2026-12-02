import type { BatteryType, CampusZone, LicenseType } from "@prisma/client";
import { EBIKE_BRAND_MODELS } from "@/lib/constants/xjtlu";

/**
 * Static catalog for the deterministic demo seed:
 * image library, per-model specs, demo accounts and hero listings.
 * Everything here is plain data; randomness lives in `generator.ts`.
 */

/* -------------------------------------------------------------------------- */
/*                               Demo accounts                                */
/* -------------------------------------------------------------------------- */

/** Shared demo password for every seeded account (hashed once by the seed script). */
export const DEMO_PASSWORD = "Xjtlu2026!";

export const DEMO_ACCOUNTS = {
  buyer: { email: "buyer@student.xjtlu.edu.cn", label: "买家演示账号" },
  seller: { email: "seller@student.xjtlu.edu.cn", label: "卖家演示账号" },
  admin: { email: "admin@xjtlu.edu.cn", label: "管理员演示账号" },
} as const;

export type DemoAccountKey = keyof typeof DEMO_ACCOUNTS;

export interface SeedAccountProfile {
  /** Stable deterministic primary key used across all seeded relations. */
  id: string;
  email: string;
  name: string;
  canBuy: boolean;
  isSeller: boolean;
  isAdmin: boolean;
  campusZone: CampusZone;
  contactWechat: string | null;
  contactPhone: string | null;
  /** How many days before `now` the account was registered. */
  registeredDaysAgo: number;
  demo?: DemoAccountKey;
}

/** 14 campus accounts: 1 admin + 5 sellers (who can also buy) + 8 buyers. */
export const SEED_ACCOUNTS: readonly SeedAccountProfile[] = [
  {
    id: "seed_user_admin",
    email: DEMO_ACCOUNTS.admin.email,
    name: "平台运营管理员",
    canBuy: false,
    isSeller: false,
    isAdmin: true,
    campusZone: "SUZHOU_CAMPUS",
    contactWechat: null,
    contactPhone: null,
    registeredDaysAgo: 400,
    demo: "admin",
  },
  // ---- Sellers (canBuy: true, isSeller: true) ----
  {
    id: "seed_user_seller_demo",
    email: DEMO_ACCOUNTS.seller.email,
    name: "陈思远",
    canBuy: true,
    isSeller: true,
    isAdmin: false,
    campusZone: "WENXING",
    contactWechat: "siyuan_xjtlu",
    contactPhone: "13812345601",
    registeredDaysAgo: 360,
    demo: "seller",
  },
  {
    id: "seed_user_seller_02",
    email: "yuchen.li21@student.xjtlu.edu.cn",
    name: "李雨辰",
    canBuy: true,
    isSeller: true,
    isAdmin: false,
    campusZone: "WENHUI",
    contactWechat: "yuchen_ride",
    contactPhone: "13912345602",
    registeredDaysAgo: 340,
  },
  {
    id: "seed_user_seller_03",
    email: "hao.zhang20@student.xjtlu.edu.cn",
    name: "张浩然",
    canBuy: true,
    isSeller: true,
    isAdmin: false,
    campusZone: "WENYUAN",
    contactWechat: "haoran_zh",
    contactPhone: "13712345603",
    registeredDaysAgo: 320,
  },
  {
    id: "seed_user_seller_04",
    email: "xinyi.liu21@student.xjtlu.edu.cn",
    name: "刘心怡",
    canBuy: true,
    isSeller: true,
    isAdmin: false,
    campusZone: "WENCUI",
    contactWechat: "xinyi_l",
    contactPhone: "13612345604",
    registeredDaysAgo: 300,
  },
  {
    id: "seed_user_seller_05",
    email: "ming.zhou@xjtlu.edu.cn",
    name: "周明（教职工）",
    canBuy: true,
    isSeller: true,
    isAdmin: false,
    campusZone: "TAICANG",
    contactWechat: "zhouming_tc",
    contactPhone: "13512345605",
    registeredDaysAgo: 280,
  },
  // ---- Buyers (canBuy: true, isSeller: false) ----
  {
    id: "seed_user_buyer_demo",
    email: DEMO_ACCOUNTS.buyer.email,
    name: "王一诺",
    canBuy: true,
    isSeller: false,
    isAdmin: false,
    campusZone: "WENCUI",
    contactWechat: "yinuo_w",
    contactPhone: "13812345611",
    registeredDaysAgo: 260,
    demo: "buyer",
  },
  {
    id: "seed_user_buyer_02",
    email: "jiaqi.sun23@student.xjtlu.edu.cn",
    name: "孙佳琪",
    canBuy: true,
    isSeller: false,
    isAdmin: false,
    campusZone: "WENXING",
    contactWechat: "jiaqi_s23",
    contactPhone: null,
    registeredDaysAgo: 250,
  },
  {
    id: "seed_user_buyer_03",
    email: "zekai.wu23@student.xjtlu.edu.cn",
    name: "吴泽楷",
    canBuy: true,
    isSeller: false,
    isAdmin: false,
    campusZone: "WENYUAN",
    contactWechat: null,
    contactPhone: "13912345613",
    registeredDaysAgo: 240,
  },
  {
    id: "seed_user_buyer_04",
    email: "ruoxi.huang24@student.xjtlu.edu.cn",
    name: "黄若溪",
    canBuy: true,
    isSeller: false,
    isAdmin: false,
    campusZone: "SUZHOU_CAMPUS",
    contactWechat: "ruoxi_h",
    contactPhone: null,
    registeredDaysAgo: 230,
  },
  {
    id: "seed_user_buyer_05",
    email: "tianyu.zhao22@student.xjtlu.edu.cn",
    name: "赵天宇",
    canBuy: true,
    isSeller: false,
    isAdmin: false,
    campusZone: "TAICANG",
    contactWechat: "tianyu_z",
    contactPhone: "13712345615",
    registeredDaysAgo: 220,
  },
  {
    id: "seed_user_buyer_06",
    email: "shuyi.xu24@student.xjtlu.edu.cn",
    name: "徐书怡",
    canBuy: true,
    isSeller: false,
    isAdmin: false,
    campusZone: "WENHUI",
    contactWechat: "shuyi_x",
    contactPhone: null,
    registeredDaysAgo: 210,
  },
  {
    id: "seed_user_buyer_07",
    email: "boyang.ma23@student.xjtlu.edu.cn",
    name: "马博阳",
    canBuy: true,
    isSeller: false,
    isAdmin: false,
    campusZone: "WENCUI",
    contactWechat: null,
    contactPhone: "13612345617",
    registeredDaysAgo: 200,
  },
  {
    id: "seed_user_buyer_08",
    email: "anqi.he@xjtlu.edu.cn",
    name: "何安琪（教职工）",
    canBuy: true,
    isSeller: false,
    isAdmin: false,
    campusZone: "SUZHOU_CAMPUS",
    contactWechat: "anqi_he",
    contactPhone: "13512345618",
    registeredDaysAgo: 195,
  },
];

/* -------------------------------------------------------------------------- */
/*                            Static image library                            */
/* -------------------------------------------------------------------------- */

export type ImageStyle = "SMART_SCOOTER" | "COMMUTER" | "COMPACT" | "RETRO";

export const SEED_IMAGE_PATHS: readonly string[] = Array.from(
  { length: 16 },
  (_, i) => `/seed-images/ebike-${String(i + 1).padStart(2, "0")}.jpg`,
);

/** 16 static images (public/seed-images) grouped by visual style (4 per group). */
export const SEED_IMAGE_GROUPS: Record<ImageStyle, { label: string; images: readonly string[] }> = {
  SMART_SCOOTER: {
    label: "智能锂电踏板（九号 / 小牛 / 绿源高端款）",
    images: SEED_IMAGE_PATHS.slice(0, 4),
  },
  COMMUTER: {
    label: "长续航通勤大踏板（雅迪冠能 / 爱玛 / 台铃）",
    images: SEED_IMAGE_PATHS.slice(4, 8),
  },
  COMPACT: {
    label: "轻便代步小车（新国标轻量款）",
    images: SEED_IMAGE_PATHS.slice(8, 12),
  },
  RETRO: {
    label: "复古休闲小踏板（露娜 / 蛋蛋 / 米柚）",
    images: SEED_IMAGE_PATHS.slice(12, 16),
  },
};

/* -------------------------------------------------------------------------- */
/*                               Model catalog                                */
/* -------------------------------------------------------------------------- */

export interface ModelSpec {
  brand: string;
  model: string;
  /** New retail price in RMB (integer yuan). */
  msrp: number;
  style: ImageStyle;
  /** Nominal range on a full lithium battery (km). */
  nominalRangeKm: number;
}

const MODEL_SPEC_TABLE: Record<string, Record<string, Omit<ModelSpec, "brand" | "model">>> = {
  九号: {
    A30C: { msrp: 2999, style: "COMPACT", nominalRangeKm: 55 },
    F90M: { msrp: 4299, style: "SMART_SCOOTER", nominalRangeKm: 90 },
    "Mz MIX": { msrp: 3699, style: "COMPACT", nominalRangeKm: 65 },
    N70C: { msrp: 4999, style: "SMART_SCOOTER", nominalRangeKm: 100 },
  },
  小牛: {
    F200: { msrp: 3299, style: "COMPACT", nominalRangeKm: 60 },
    G400: { msrp: 4599, style: "SMART_SCOOTER", nominalRangeKm: 85 },
    MQi2: { msrp: 3999, style: "RETRO", nominalRangeKm: 70 },
    "UQi+": { msrp: 3499, style: "COMPACT", nominalRangeKm: 60 },
  },
  雅迪: {
    DE2: { msrp: 2599, style: "COMPACT", nominalRangeKm: 50 },
    "冠能 T5": { msrp: 3999, style: "COMMUTER", nominalRangeKm: 95 },
    "冠能 M6": { msrp: 4699, style: "COMMUTER", nominalRangeKm: 110 },
    莱茵: { msrp: 2899, style: "RETRO", nominalRangeKm: 60 },
  },
  爱玛: {
    露娜: { msrp: 2699, style: "RETRO", nominalRangeKm: 55 },
    蛋蛋: { msrp: 2299, style: "RETRO", nominalRangeKm: 45 },
    "指挥官 2023": { msrp: 3299, style: "COMMUTER", nominalRangeKm: 80 },
    "麦 Mio": { msrp: 2499, style: "COMPACT", nominalRangeKm: 50 },
  },
  台铃: {
    赤兔: { msrp: 2799, style: "COMMUTER", nominalRangeKm: 75 },
    超能二代: { msrp: 2399, style: "COMMUTER", nominalRangeKm: 70 },
    米柚: { msrp: 2199, style: "RETRO", nominalRangeKm: 45 },
    小狮子: { msrp: 2599, style: "COMPACT", nominalRangeKm: 55 },
  },
  绿源: {
    INNO5: { msrp: 3599, style: "SMART_SCOOTER", nominalRangeKm: 80 },
    MODA3: { msrp: 2999, style: "COMMUTER", nominalRangeKm: 70 },
    S70: { msrp: 2699, style: "COMMUTER", nominalRangeKm: 65 },
    ZFA: { msrp: 2399, style: "COMPACT", nominalRangeKm: 50 },
  },
};

/** Flattened model specs aligned 1:1 with `EBIKE_BRAND_MODELS`. */
export const MODEL_SPECS: readonly ModelSpec[] = EBIKE_BRAND_MODELS.flatMap(({ brand, models }) =>
  models.map((model) => {
    const spec = MODEL_SPEC_TABLE[brand]?.[model];
    if (!spec) throw new Error(`Missing seed model spec for ${brand} ${model}`);
    return { brand, model, ...spec };
  }),
);

/** Relative listing frequency per brand on a Suzhou campus second-hand market. */
export const BRAND_POPULARITY: Record<string, number> = {
  雅迪: 1.4,
  爱玛: 1.3,
  九号: 1.2,
  小牛: 1.0,
  台铃: 0.9,
  绿源: 0.7,
};

export function findModelSpec(brand: string, model: string): ModelSpec {
  const spec = MODEL_SPECS.find((s) => s.brand === brand && s.model === model);
  if (!spec) throw new Error(`Unknown seed model ${brand} ${model}`);
  return spec;
}

/* -------------------------------------------------------------------------- */
/*                         Hero listings (demo script)                        */
/* -------------------------------------------------------------------------- */

export interface HeroListingConfig {
  key: string;
  sellerId: string;
  brand: string;
  model: string;
  title: string;
  description: string;
  ageMonths: number;
  batteryType: BatteryType;
  batteryHealth: number;
  licenseType: LicenseType;
  accessories: readonly string[];
  campusZone: CampusZone;
  pickupLandmark: string;
  /** 2–3 distinct images for the detail-page gallery. */
  images: readonly string[];
  /** Days before `now` the listing went live. */
  listedDaysAgo: number;
  /** askingPrice / fair reference price (≤1 means good value). */
  priceRatio: number;
}

const img = (n: number): string => `/seed-images/ebike-${String(n).padStart(2, "0")}.jpg`;

/** Six showcase vehicles, always AVAILABLE + APPROVED with multi-image galleries. */
export const HERO_LISTINGS: readonly HeroListingConfig[] = [
  {
    key: "hero-ninebot-f90m",
    sellerId: "seed_user_seller_demo",
    brand: "九号",
    model: "F90M",
    title: "九号 F90M 锂电智能款｜正式绿牌｜续航实测 80km",
    description:
      "大三下学期购入，日常文星公寓 ⇄ 苏州校区中心楼通勤。手机 NFC 解锁、APP 定位正常，电池健康 92%，当面解绑账号并协助办理绿牌过户。",
    ageMonths: 10,
    batteryType: "LITHIUM",
    batteryHealth: 92,
    licenseType: "GREEN_PLATE",
    accessories: ["原装充电器", "3C 认证头盔", "U 型防盗锁", "备用钥匙"],
    campusZone: "WENXING",
    pickupLandmark: "文星广场东北角车棚",
    images: [img(1), img(2), img(3)],
    listedDaysAgo: 6,
    priceRatio: 0.94,
  },
  {
    key: "hero-yadea-m6",
    sellerId: "seed_user_seller_demo",
    brand: "雅迪",
    model: "冠能 M6",
    title: "雅迪冠能 M6 长续航大踏板｜绿牌｜毕业低价转",
    description:
      "毕业回国转让，冠能石墨烯版续航扎实，从文萃公寓到苏州校区教学区往返一周一充。车身轻微划痕已拍照说明，可在文萃广场南门当面试骑。",
    ageMonths: 16,
    batteryType: "LITHIUM",
    batteryHealth: 86,
    licenseType: "GREEN_PLATE",
    accessories: ["原装充电器", "挡风被 / 雨衣", "手机支架"],
    campusZone: "WENCUI",
    pickupLandmark: "文萃广场南门充电桩旁",
    images: [img(5), img(6)],
    listedDaysAgo: 11,
    priceRatio: 0.9,
  },
  {
    key: "hero-niu-mqi2",
    sellerId: "seed_user_seller_02",
    brand: "小牛",
    model: "MQi2",
    title: "小牛 MQi2 复古款｜锂电 88%｜文荟公寓自提",
    description:
      "颜值在线的复古小牛，日常文荟公寓 ⇄ 苏州校区南区 SD 楼通勤。中控屏与大灯正常，附原装充电器与 U 型锁，支持校内保卫处登记陪同。",
    ageMonths: 14,
    batteryType: "LITHIUM",
    batteryHealth: 88,
    licenseType: "GREEN_PLATE",
    accessories: ["原装充电器", "U 型防盗锁"],
    campusZone: "WENHUI",
    pickupLandmark: "文荟公寓南门车棚",
    images: [img(13), img(14), img(15)],
    listedDaysAgo: 4,
    priceRatio: 0.97,
  },
  {
    key: "hero-aima-luna",
    sellerId: "seed_user_seller_03",
    brand: "爱玛",
    model: "露娜",
    title: "爱玛露娜｜临时白牌｜女生自用 通勤轻便",
    description:
      "自用一年半，主要往返文缘公寓与苏州校区教学区。铅酸电池去年更换，续航约 35km，适合宿舍到教学楼短途代步，价格可小刀。",
    ageMonths: 18,
    batteryType: "LEAD_ACID",
    batteryHealth: 78,
    licenseType: "TEMP_WHITE_PLATE",
    accessories: ["原装充电器", "3C 认证头盔"],
    campusZone: "WENYUAN",
    pickupLandmark: "文缘公寓南门非机动车棚",
    images: [img(16), img(12)],
    listedDaysAgo: 9,
    priceRatio: 0.98,
  },
  {
    key: "hero-tailg-chitu",
    sellerId: "seed_user_seller_04",
    brand: "台铃",
    model: "赤兔",
    title: "台铃赤兔 锂电通勤｜苏州校区教学区现车｜可试骑",
    description:
      "停放在苏州校区中心楼北门车棚，下课即可就近看车试骑；也可约在四大公寓交割。刹车片上月新换，附备用钥匙与雨衣。",
    ageMonths: 8,
    batteryType: "LITHIUM",
    batteryHealth: 94,
    licenseType: "NO_PLATE",
    accessories: ["原装充电器", "备用钥匙", "挡风被 / 雨衣"],
    campusZone: "SUZHOU_CAMPUS",
    pickupLandmark: "苏州校区中心楼北门车棚",
    images: [img(7), img(8)],
    listedDaysAgo: 3,
    priceRatio: 1.0,
  },
  {
    key: "hero-luyuan-inno5",
    sellerId: "seed_user_seller_05",
    brand: "绿源",
    model: "INNO5",
    title: "绿源 INNO5 液冷电机｜太仓校区｜教职工自用",
    description:
      "教职工自用车，太仓校区室内车库停放，太仓宿舍区也可自提。液冷电机静音、锂电健康 95%，配齐全套原装配件。",
    ageMonths: 6,
    batteryType: "LITHIUM",
    batteryHealth: 95,
    licenseType: "GREEN_PLATE",
    accessories: ["原装充电器", "3C 认证头盔", "U 型防盗锁", "手机支架", "备用钥匙"],
    campusZone: "TAICANG",
    pickupLandmark: "太仓校区教学主楼北广场",
    images: [img(4), img(2), img(9)],
    listedDaysAgo: 14,
    priceRatio: 0.96,
  },
];
