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
  /** Seeded as currently BANNED for admin user-governance coverage. */
  banned?: boolean;
}

/** 60 campus accounts: 1 admin + 20 sellers (who can also buy) + 39 buyers (2 banned). */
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
  // ---- Sellers (20: canBuy: true, isSeller: true) ----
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
  {
    id: "seed_user_seller_06",
    email: "bowen.xu22@student.xjtlu.edu.cn",
    name: "徐博文",
    canBuy: true,
    isSeller: true,
    isAdmin: false,
    campusZone: "WENXING",
    contactWechat: "bowen_x22",
    contactPhone: "13812345606",
    registeredDaysAgo: 274,
  },
  {
    id: "seed_user_seller_07",
    email: "yuqing.zhao21@student.xjtlu.edu.cn",
    name: "赵语晴",
    canBuy: true,
    isSeller: true,
    isAdmin: false,
    campusZone: "WENYUAN",
    contactWechat: "yuqing_zh",
    contactPhone: "13912345607",
    registeredDaysAgo: 268,
  },
  {
    id: "seed_user_seller_08",
    email: "junhao.wu20@student.xjtlu.edu.cn",
    name: "吴俊豪",
    canBuy: true,
    isSeller: true,
    isAdmin: false,
    campusZone: "WENHUI",
    contactWechat: "junhao_wu",
    contactPhone: "13712345608",
    registeredDaysAgo: 262,
  },
  {
    id: "seed_user_seller_09",
    email: "kexin.sun21@student.xjtlu.edu.cn",
    name: "孙可欣",
    canBuy: true,
    isSeller: true,
    isAdmin: false,
    campusZone: "WENCUI",
    contactWechat: "kexin_sun",
    contactPhone: "13612345609",
    registeredDaysAgo: 256,
  },
  {
    id: "seed_user_seller_10",
    email: "wei.lin@xjtlu.edu.cn",
    name: "林伟（教职工）",
    canBuy: true,
    isSeller: true,
    isAdmin: false,
    campusZone: "SUZHOU_CAMPUS",
    contactWechat: "linwei_xjtlu",
    contactPhone: "13512345610",
    registeredDaysAgo: 250,
  },
  {
    id: "seed_user_seller_11",
    email: "ziang.huang22@student.xjtlu.edu.cn",
    name: "黄子昂",
    canBuy: true,
    isSeller: true,
    isAdmin: false,
    campusZone: "TAICANG",
    contactWechat: "ziang_h22",
    contactPhone: "13812345621",
    registeredDaysAgo: 244,
  },
  {
    id: "seed_user_seller_12",
    email: "mengqi.zhu21@student.xjtlu.edu.cn",
    name: "朱梦琪",
    canBuy: true,
    isSeller: true,
    isAdmin: false,
    campusZone: "WENXING",
    contactWechat: "mengqi_z21",
    contactPhone: "13912345622",
    registeredDaysAgo: 238,
  },
  {
    id: "seed_user_seller_13",
    email: "chengyu.guo20@student.xjtlu.edu.cn",
    name: "郭承宇",
    canBuy: true,
    isSeller: true,
    isAdmin: false,
    campusZone: "WENYUAN",
    contactWechat: "chengyu_g",
    contactPhone: "13712345623",
    registeredDaysAgo: 232,
  },
  {
    id: "seed_user_seller_14",
    email: "siyuan.lu22@student.xjtlu.edu.cn",
    name: "陆思源",
    canBuy: true,
    isSeller: true,
    isAdmin: false,
    campusZone: "WENHUI",
    contactWechat: "siyuan_lu",
    contactPhone: "13612345624",
    registeredDaysAgo: 226,
  },
  {
    id: "seed_user_seller_15",
    email: "zihan.gao21@student.xjtlu.edu.cn",
    name: "高子涵",
    canBuy: true,
    isSeller: true,
    isAdmin: false,
    campusZone: "WENCUI",
    contactWechat: "zihan_g21",
    contactPhone: "13512345625",
    registeredDaysAgo: 220,
  },
  {
    id: "seed_user_seller_16",
    email: "mingxuan.song22@student.xjtlu.edu.cn",
    name: "宋明轩",
    canBuy: true,
    isSeller: true,
    isAdmin: false,
    campusZone: "SUZHOU_CAMPUS",
    contactWechat: "mx_song22",
    contactPhone: "13812345626",
    registeredDaysAgo: 214,
  },
  {
    id: "seed_user_seller_17",
    email: "jiayi.tang@xjtlu.edu.cn",
    name: "唐佳怡（教职工）",
    canBuy: true,
    isSeller: true,
    isAdmin: false,
    campusZone: "TAICANG",
    contactWechat: "tangjiayi_tc",
    contactPhone: "13912345627",
    registeredDaysAgo: 208,
  },
  {
    id: "seed_user_seller_18",
    email: "yifan.deng21@student.xjtlu.edu.cn",
    name: "邓一凡",
    canBuy: true,
    isSeller: true,
    isAdmin: false,
    campusZone: "WENXING",
    contactWechat: "yifan_d21",
    contactPhone: "13712345628",
    registeredDaysAgo: 202,
  },
  {
    id: "seed_user_seller_19",
    email: "xinyu.feng22@student.xjtlu.edu.cn",
    name: "冯欣宇",
    canBuy: true,
    isSeller: true,
    isAdmin: false,
    campusZone: "WENYUAN",
    contactWechat: "xinyu_f22",
    contactPhone: "13612345629",
    registeredDaysAgo: 196,
  },
  {
    id: "seed_user_seller_20",
    email: "haoyu.cao21@student.xjtlu.edu.cn",
    name: "曹昊宇",
    canBuy: true,
    isSeller: true,
    isAdmin: false,
    campusZone: "WENHUI",
    contactWechat: "haoyu_c21",
    contactPhone: "13512345630",
    registeredDaysAgo: 190,
  },
  // ---- Buyers (39: canBuy: true, isSeller: false) ----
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
  {
    id: "seed_user_buyer_09",
    email: "zixuan.wang24@student.xjtlu.edu.cn",
    name: "王子轩",
    canBuy: true,
    isSeller: false,
    isAdmin: false,
    campusZone: "WENXING",
    contactWechat: "zixuan_w24",
    contactPhone: "13812345701",
    registeredDaysAgo: 188,
  },
  {
    id: "seed_user_buyer_10",
    email: "yutong.li23@student.xjtlu.edu.cn",
    name: "李雨彤",
    canBuy: true,
    isSeller: false,
    isAdmin: false,
    campusZone: "WENYUAN",
    contactWechat: "yutong_l23",
    contactPhone: null,
    registeredDaysAgo: 185,
  },
  {
    id: "seed_user_buyer_11",
    email: "haocheng.liu22@student.xjtlu.edu.cn",
    name: "刘浩成",
    canBuy: true,
    isSeller: false,
    isAdmin: false,
    campusZone: "WENHUI",
    contactWechat: "haocheng_22",
    contactPhone: "13912345702",
    registeredDaysAgo: 182,
  },
  {
    id: "seed_user_buyer_12",
    email: "wanqing.chen24@student.xjtlu.edu.cn",
    name: "陈婉晴",
    canBuy: true,
    isSeller: false,
    isAdmin: false,
    campusZone: "WENCUI",
    contactWechat: "wanqing_c",
    contactPhone: null,
    registeredDaysAgo: 179,
  },
  {
    id: "seed_user_buyer_13",
    email: "jiahao.yang23@student.xjtlu.edu.cn",
    name: "杨家豪",
    canBuy: true,
    isSeller: false,
    isAdmin: false,
    campusZone: "SUZHOU_CAMPUS",
    contactWechat: null,
    contactPhone: "13712345703",
    registeredDaysAgo: 176,
  },
  {
    id: "seed_user_buyer_14",
    email: "yiyi.zhou24@student.xjtlu.edu.cn",
    name: "周一一",
    canBuy: true,
    isSeller: false,
    isAdmin: false,
    campusZone: "TAICANG",
    contactWechat: "yiyi_zh24",
    contactPhone: null,
    registeredDaysAgo: 172,
  },
  {
    id: "seed_user_buyer_15",
    email: "chengze.wu22@student.xjtlu.edu.cn",
    name: "吴承泽",
    canBuy: true,
    isSeller: false,
    isAdmin: false,
    campusZone: "WENXING",
    contactWechat: "chengze_w",
    contactPhone: "13612345704",
    registeredDaysAgo: 168,
  },
  {
    id: "seed_user_buyer_16",
    email: "xiner.zhang23@student.xjtlu.edu.cn",
    name: "张馨儿",
    canBuy: true,
    isSeller: false,
    isAdmin: false,
    campusZone: "WENYUAN",
    contactWechat: "xiner_z23",
    contactPhone: null,
    registeredDaysAgo: 164,
  },
  {
    id: "seed_user_buyer_17",
    email: "botong.zhao24@student.xjtlu.edu.cn",
    name: "赵博通",
    canBuy: true,
    isSeller: false,
    isAdmin: false,
    campusZone: "WENHUI",
    contactWechat: "botong_zh",
    contactPhone: "13512345705",
    registeredDaysAgo: 160,
  },
  {
    id: "seed_user_buyer_18",
    email: "shuhan.lin23@student.xjtlu.edu.cn",
    name: "林书涵",
    canBuy: true,
    isSeller: false,
    isAdmin: false,
    campusZone: "WENCUI",
    contactWechat: "shuhan_l",
    contactPhone: null,
    registeredDaysAgo: 155,
  },
  {
    id: "seed_user_buyer_19",
    email: "yichen.xu22@student.xjtlu.edu.cn",
    name: "徐艺辰",
    canBuy: true,
    isSeller: false,
    isAdmin: false,
    campusZone: "SUZHOU_CAMPUS",
    contactWechat: "yichen_x22",
    contactPhone: "13812345706",
    registeredDaysAgo: 150,
  },
  {
    id: "seed_user_buyer_20",
    email: "qiqi.sun24@student.xjtlu.edu.cn",
    name: "孙琪琪",
    canBuy: true,
    isSeller: false,
    isAdmin: false,
    campusZone: "TAICANG",
    contactWechat: "qiqi_s24",
    contactPhone: null,
    registeredDaysAgo: 145,
  },
  {
    id: "seed_user_buyer_21",
    email: "mingze.zhu23@student.xjtlu.edu.cn",
    name: "朱明泽",
    canBuy: true,
    isSeller: false,
    isAdmin: false,
    campusZone: "WENXING",
    contactWechat: null,
    contactPhone: "13912345707",
    registeredDaysAgo: 140,
  },
  {
    id: "seed_user_buyer_22",
    email: "ruyan.guo24@student.xjtlu.edu.cn",
    name: "郭如妍",
    canBuy: true,
    isSeller: false,
    isAdmin: false,
    campusZone: "WENYUAN",
    contactWechat: "ruyan_g24",
    contactPhone: null,
    registeredDaysAgo: 135,
  },
  {
    id: "seed_user_buyer_23",
    email: "jiaxuan.he22@student.xjtlu.edu.cn",
    name: "何家轩",
    canBuy: true,
    isSeller: false,
    isAdmin: false,
    campusZone: "WENHUI",
    contactWechat: "jiaxuan_h",
    contactPhone: "13712345708",
    registeredDaysAgo: 130,
  },
  {
    id: "seed_user_buyer_24",
    email: "leilei.lu23@student.xjtlu.edu.cn",
    name: "陆蕾蕾",
    canBuy: true,
    isSeller: false,
    isAdmin: false,
    campusZone: "WENCUI",
    contactWechat: "leilei_lu",
    contactPhone: null,
    registeredDaysAgo: 125,
  },
  {
    id: "seed_user_buyer_25",
    email: "wenhao.gao24@student.xjtlu.edu.cn",
    name: "高文昊",
    canBuy: true,
    isSeller: false,
    isAdmin: false,
    campusZone: "SUZHOU_CAMPUS",
    contactWechat: "wenhao_g",
    contactPhone: "13612345709",
    registeredDaysAgo: 120,
  },
  {
    id: "seed_user_buyer_26",
    email: "yaxuan.song23@student.xjtlu.edu.cn",
    name: "宋雅萱",
    canBuy: true,
    isSeller: false,
    isAdmin: false,
    campusZone: "TAICANG",
    contactWechat: "yaxuan_s",
    contactPhone: null,
    registeredDaysAgo: 115,
  },
  {
    id: "seed_user_buyer_27",
    email: "ziyi.tang24@student.xjtlu.edu.cn",
    name: "唐子怡",
    canBuy: true,
    isSeller: false,
    isAdmin: false,
    campusZone: "WENXING",
    contactWechat: "ziyi_t24",
    contactPhone: null,
    registeredDaysAgo: 110,
  },
  {
    id: "seed_user_buyer_28",
    email: "yuhang.deng22@student.xjtlu.edu.cn",
    name: "邓宇航",
    canBuy: true,
    isSeller: false,
    isAdmin: false,
    campusZone: "WENYUAN",
    contactWechat: null,
    contactPhone: "13512345710",
    registeredDaysAgo: 105,
  },
  {
    id: "seed_user_buyer_29",
    email: "peishan.feng23@student.xjtlu.edu.cn",
    name: "冯佩珊",
    canBuy: true,
    isSeller: false,
    isAdmin: false,
    campusZone: "WENHUI",
    contactWechat: "peishan_f",
    contactPhone: null,
    registeredDaysAgo: 100,
  },
  {
    id: "seed_user_buyer_30",
    email: "yize.cao24@student.xjtlu.edu.cn",
    name: "曹一泽",
    canBuy: true,
    isSeller: false,
    isAdmin: false,
    campusZone: "WENCUI",
    contactWechat: "yize_cao",
    contactPhone: "13812345711",
    registeredDaysAgo: 94,
  },
  {
    id: "seed_user_buyer_31",
    email: "keying.qian23@student.xjtlu.edu.cn",
    name: "钱可颖",
    canBuy: true,
    isSeller: false,
    isAdmin: false,
    campusZone: "SUZHOU_CAMPUS",
    contactWechat: "keying_q",
    contactPhone: null,
    registeredDaysAgo: 88,
  },
  {
    id: "seed_user_buyer_32",
    email: "zhihao.shen24@student.xjtlu.edu.cn",
    name: "沈志豪",
    canBuy: true,
    isSeller: false,
    isAdmin: false,
    campusZone: "TAICANG",
    contactWechat: "zhihao_s",
    contactPhone: "13912345712",
    registeredDaysAgo: 82,
  },
  {
    id: "seed_user_buyer_33",
    email: "yuhan.pan22@student.xjtlu.edu.cn",
    name: "潘雨涵",
    canBuy: true,
    isSeller: false,
    isAdmin: false,
    campusZone: "WENXING",
    contactWechat: "yuhan_p22",
    contactPhone: null,
    registeredDaysAgo: 76,
  },
  {
    id: "seed_user_buyer_34",
    email: "tianyuan.ye23@student.xjtlu.edu.cn",
    name: "叶天元",
    canBuy: true,
    isSeller: false,
    isAdmin: false,
    campusZone: "WENYUAN",
    contactWechat: null,
    contactPhone: "13712345713",
    registeredDaysAgo: 70,
  },
  {
    id: "seed_user_buyer_35",
    email: "xinyue.cheng24@student.xjtlu.edu.cn",
    name: "程心悦",
    canBuy: true,
    isSeller: false,
    isAdmin: false,
    campusZone: "WENHUI",
    contactWechat: "xinyue_ch",
    contactPhone: null,
    registeredDaysAgo: 64,
  },
  {
    id: "seed_user_buyer_36",
    email: "jinbo.yu23@student.xjtlu.edu.cn",
    name: "余锦博",
    canBuy: true,
    isSeller: false,
    isAdmin: false,
    campusZone: "WENCUI",
    contactWechat: "jinbo_yu",
    contactPhone: "13612345714",
    registeredDaysAgo: 58,
  },
  {
    id: "seed_user_buyer_37",
    email: "shiyu.jiang@xjtlu.edu.cn",
    name: "蒋诗语（教职工）",
    canBuy: true,
    isSeller: false,
    isAdmin: false,
    campusZone: "TAICANG",
    contactWechat: "shiyu_jiang",
    contactPhone: "13512345715",
    registeredDaysAgo: 52,
  },
  {
    id: "seed_user_buyer_38",
    email: "zhe.han23@student.xjtlu.edu.cn",
    name: "韩哲",
    canBuy: true,
    isSeller: false,
    isAdmin: false,
    campusZone: "WENXING",
    contactWechat: null,
    contactPhone: "13812345716",
    registeredDaysAgo: 46,
    banned: true,
  },
  {
    id: "seed_user_buyer_39",
    email: "ying.xie24@student.xjtlu.edu.cn",
    name: "谢莹",
    canBuy: true,
    isSeller: false,
    isAdmin: false,
    campusZone: "WENCUI",
    contactWechat: "ying_xie24",
    contactPhone: null,
    registeredDaysAgo: 40,
    banned: true,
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
    listedDaysAgo: 1,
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
    listedDaysAgo: 2,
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
    listedDaysAgo: 1,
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
    listedDaysAgo: 2,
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
    listedDaysAgo: 1,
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
    listedDaysAgo: 3,
    priceRatio: 0.96,
  },
];
