import { z } from "zod";
import { CAMPUS_ZONES } from "@/lib/validation/auth";

export const ALLOWED_IMAGE_URL_REGEX =
  /^(\/api\/v1\/images\/[a-zA-Z0-9_-]+|\/seed-images\/ebike-\d{2}\.jpg)$/;

export const vehicleCreateSchema = z.object({
  title: z
    .string()
    .trim()
    .min(4, "车辆标题至少填写 4 个字符")
    .max(80, "车辆标题不能超过 80 个字符"),
  brand: z
    .string()
    .trim()
    .min(1, "请选择或输入车辆品牌")
    .max(30, "品牌名称不能超过 30 个字符"),
  model: z
    .string()
    .trim()
    .min(1, "请选择或输入具体车型")
    .max(40, "车型名称不能超过 40 个字符"),
  originalPrice: z.coerce
    .number()
    .int("购入原价必须为整数")
    .min(500, "购入原价至少 500 元")
    .max(30000, "购入原价不能超过 30000 元"),
  askingPrice: z.coerce
    .number()
    .int("挂牌价必须为整数")
    .min(100, "挂牌价至少 100 元")
    .max(30000, "挂牌价不能超过 30000 元"),
  purchaseYear: z.coerce
    .number()
    .int("购入年份必须为整数")
    .min(2018, "购入年份不早于 2018 年")
    .max(2027, "购入年份不晚于 2027 年"),
  ageMonths: z.coerce
    .number()
    .int("车龄必须为整数")
    .min(0, "车龄不能小于 0 个月")
    .max(120, "车龄不能超过 120 个月"),
  batteryType: z.enum(["LITHIUM", "LEAD_ACID"], {
    errorMap: () => ({ message: "请选择电池类型" }),
  }),
  batteryHealth: z.coerce
    .number()
    .int("电池健康度必须为整数")
    .min(30, "电池健康度不能低于 30%")
    .max(100, "电池健康度不能超过 100%"),
  rangeKm: z.coerce
    .number()
    .int("实测续航必须为整数")
    .min(10, "实测续航至少 10 km")
    .max(250, "实测续航不能超过 250 km"),
  licenseType: z.enum(["GREEN_PLATE", "TEMP_WHITE_PLATE", "NO_PLATE"], {
    errorMap: () => ({ message: "请选择苏州牌照类型" }),
  }),
  accessories: z
    .array(z.string().trim().min(1).max(30))
    .max(10, "随车配件最多选择 10 项")
    .default([]),
  campusZone: z.enum(CAMPUS_ZONES, {
    errorMap: () => ({ message: "请选择车辆所在校区与公寓" }),
  }),
  pickupLandmark: z
    .string()
    .trim()
    .min(2, "请填写具体交割地标（至少 2 个字符）")
    .max(60, "交割地标不能超过 60 个字符"),
  description: z
    .string()
    .trim()
    .min(10, "车况说明至少填写 10 个字符")
    .max(1200, "车况说明不能超过 1200 个字符"),
  images: z
    .array(
      z
        .string()
        .trim()
        .max(256, "图片地址过长")
        .regex(ALLOWED_IMAGE_URL_REGEX, "图片地址不合法"),
    )
    .min(1, "请至少上传 1 张车辆照片")
    .max(6, "最多上传 6 张车辆照片"),
});

export const vehicleUpdateSchema = vehicleCreateSchema
  .partial()
  .extend({
    // Override `.default([])` from create schema so partial updates do not wipe existing accessories when omitted.
    accessories: z
      .array(z.string().trim().min(1).max(30))
      .max(10, "随车配件最多选择 10 项")
      .optional(),
    status: z
      .enum(["AVAILABLE", "OFF_SHELF"], {
        errorMap: () => ({ message: "仅支持在「在售中」与「已下架」之间切换" }),
      })
      .optional(),
  })
  .refine((data) => Object.keys(data).length > 0, {
    message: "请至少修改一项内容",
  });

export const pricingSuggestionQuerySchema = z.object({
  brand: z.string().trim().min(1, "请输入品牌").max(30),
  ageMonths: z.coerce.number().int().min(0).max(120),
  askingPrice: z.preprocess(
    (v) => (v === "" || v === undefined ? undefined : v),
    z.coerce.number().int().min(1).max(30000).optional(),
  ),
  licenseType: z.enum(["GREEN_PLATE", "TEMP_WHITE_PLATE", "NO_PLATE"]).optional(),
  excludeVehicleId: z.string().trim().min(1).max(64).optional(),
});

export const createReservationSchema = z.object({
  vehicleId: z.string().trim().min(1, "缺少目标车辆编号").max(64, "车辆编号不合法"),
  scheduledAt: z
    .string()
    .trim()
    .refine((v) => !Number.isNaN(Date.parse(v)), "请选择有效的看车时间"),
  pickupLandmark: z
    .string()
    .trim()
    .min(2, "请填写约定交割地标（至少 2 个字符）")
    .max(60, "约定交割地标不能超过 60 个字符"),
  buyerNote: z
    .string()
    .trim()
    .max(300, "留言备注不能超过 300 个字符")
    .default(""),
});

export const confirmReservationSchema = z.object({
  agreedPrice: z.coerce
    .number()
    .int("成交价格必须为整数")
    .min(100, "成交价格至少 100 元")
    .max(30000, "成交价格不能超过 30000 元"),
});

export const favoriteToggleSchema = z.object({
  vehicleId: z.string().trim().min(1, "缺少车辆编号").max(64, "车辆编号不合法"),
});

export type VehicleCreateInput = z.infer<typeof vehicleCreateSchema>;
export type VehicleUpdateInput = z.infer<typeof vehicleUpdateSchema>;
export type PricingSuggestionQueryInput = z.infer<typeof pricingSuggestionQuerySchema>;
export type CreateReservationInput = z.infer<typeof createReservationSchema>;
export type ConfirmReservationInput = z.infer<typeof confirmReservationSchema>;
export type FavoriteToggleInput = z.infer<typeof favoriteToggleSchema>;
