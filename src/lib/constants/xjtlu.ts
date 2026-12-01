import type {
  BatteryType,
  CampusZone,
  LicenseType,
  ModerationStatus,
  ReservationStatus,
  VehicleStatus,
} from "@prisma/client";

export const PRICING_ANOMALY_LOW_RATIO = 0.45;
export const PRICING_ANOMALY_HIGH_RATIO = 1.8;

export const CAMPUS_ZONE_LABELS: Record<CampusZone, string> = {
  SIP_NORTH: "园区北校区",
  SIP_SOUTH: "园区南校区",
  WENXING_WENCUI: "文星 / 文萃宿舍区",
  HANLIN_DUSHU: "翰林 / 独墅湖周边",
  TAICANG: "太仓校区",
};

export const CAMPUS_PICKUP_LANDMARKS: Record<CampusZone, readonly string[]> = {
  SIP_NORTH: ["中心楼北门车棚", "FB 教学楼西侧停车区", "图书馆东门非机动车位"],
  SIP_SOUTH: ["南校区 SD 楼门前广场", "BS 商学院南侧非机动车棚", "南校区东门入口"],
  WENXING_WENCUI: ["文星广场东北角车棚", "文萃广场南门充电桩旁", "菁英公寓西门"],
  HANLIN_DUSHU: ["翰林缘南门广场", "独墅湖体育馆东侧车棚", "月亮湾地铁口 2 号口"],
  TAICANG: ["太仓校区教学主楼北广场", "太仓学生公寓 A 区车棚", "太仓校区东门访客停放区"],
};

export const EBIKE_BRAND_MODELS: ReadonlyArray<{
  brand: string;
  models: readonly string[];
}> = [
  { brand: "九号", models: ["A30C", "F90M", "Mz MIX", "N70C"] },
  { brand: "小牛", models: ["F200", "G400", "MQi2", "UQi+"] },
  { brand: "雅迪", models: ["DE2", "冠能 T5", "冠能 M6", "莱茵"] },
  { brand: "爱玛", models: ["露娜", "蛋蛋", "指挥官 2023", "麦 Mio"] },
  { brand: "台铃", models: ["赤兔", "超能二代", "米柚", "小狮子"] },
  { brand: "绿源", models: ["INNO5", "MODA3", "S70", "ZFA"] },
];

export const LICENSE_TYPE_LABELS: Record<LicenseType, string> = {
  GREEN_PLATE: "苏州正式绿牌",
  TEMP_WHITE_PLATE: "临时白牌",
  NO_PLATE: "无牌照",
};

export const BATTERY_TYPE_LABELS: Record<BatteryType, string> = {
  LITHIUM: "锂电池",
  LEAD_ACID: "铅酸电池",
};

export const VEHICLE_STATUS_LABELS: Record<VehicleStatus, string> = {
  AVAILABLE: "在售中",
  RESERVED: "已预订",
  SOLD: "已成交",
  OFF_SHELF: "已下架",
};

export const MODERATION_STATUS_LABELS: Record<ModerationStatus, string> = {
  APPROVED: "正常展示",
  PENDING_REVIEW: "定价待核查",
  REJECTED: "已驳回",
};

export const RESERVATION_STATUS_LABELS: Record<ReservationStatus, string> = {
  PENDING: "待卖家确认",
  ACCEPTED: "已接受（待验车）",
  REJECTED: "已拒绝",
  CANCELLED: "已取消",
  EXPIRED: "已超时失效",
  COMPLETED: "已完成交割",
};

export const ACCESSORY_OPTIONS = [
  "原装充电器",
  "3C 认证头盔",
  "U 型防盗锁",
  "挡风被 / 雨衣",
  "手机支架",
  "备用钥匙",
] as const;

export const HANDOVER_CHECKLIST_ITEMS: ReadonlyArray<{
  id: string;
  title: string;
  detail: string;
}> = [
  {
    id: "frame-vin",
    title: "核对车架号与整车编码",
    detail: "确认车架钢印与随车证件或购买凭证一致，避免来路不明车辆。",
  },
  {
    id: "plate-transfer",
    title: "查验苏州牌照及过户条件",
    detail: "正式绿牌确认车主身份证信息与线上过户/变更登记流程，校内通行贴纸按学校保卫处规定办理。",
  },
  {
    id: "battery-charger",
    title: "核对原装充电器与电池健康",
    detail: "现场通电测试充电口与电量显示，检查锂电/铅酸外壳无鼓包破损。",
  },
  {
    id: "keys-accessories",
    title: "清点主备钥匙与随车配件",
    detail: "确认机械钥匙、NFC 卡片/蓝牙绑定解绑（九号/小牛等智能车型务必当面解绑）。",
  },
  {
    id: "test-ride",
    title: "校内空旷路段试骑制动",
    detail: "重点检查前后刹车灵敏度、转向灯、夜间大灯与减震异响。",
  },
];

/** Check whether an email belongs to an official XJTLU student or staff domain. */
export function isXjtluEmail(email: string): boolean {
  const normalized = email.trim().toLowerCase();
  return (
    normalized.endsWith("@student.xjtlu.edu.cn") ||
    normalized.endsWith("@xjtlu.edu.cn")
  );
}
