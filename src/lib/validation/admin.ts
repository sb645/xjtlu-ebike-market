import { z } from "zod";

export const adminModerateVehicleSchema = z
  .object({
    action: z.enum(["APPROVE", "REJECT", "OFF_SHELF"], {
      errorMap: () => ({ message: "请选择有效的审核操作" }),
    }),
    reason: z
      .string()
      .trim()
      .max(200, "审核说明不能超过 200 个字符")
      .optional(),
  })
  .superRefine((data, ctx) => {
    if (data.action === "REJECT" && (!data.reason || data.reason.length < 2)) {
      ctx.addIssue({
        code: "custom",
        path: ["reason"],
        message: "驳回车辆时请填写原因（至少 2 个字符）",
      });
    }
  });

export const adminManageUserSchema = z.object({
  status: z.enum(["ACTIVE", "BANNED"], {
    errorMap: () => ({ message: "请选择有效的账号状态" }),
  }),
  reason: z
    .string()
    .trim()
    .max(200, "操作原因不能超过 200 个字符")
    .optional(),
});

export const adminVehiclesQuerySchema = z.object({
  q: z.string().trim().max(80).optional(),
  moderationStatus: z
    .enum(["ALL", "APPROVED", "PENDING_REVIEW", "REJECTED"])
    .default("ALL"),
  status: z
    .enum(["ALL", "AVAILABLE", "RESERVED", "SOLD", "OFF_SHELF"])
    .default("ALL"),
  page: z.coerce.number().int().min(1).max(10_000).default(1),
  pageSize: z.coerce.number().int().min(1).max(50).default(20),
});

export const adminUsersQuerySchema = z.object({
  q: z.string().trim().max(80).optional(),
  status: z.enum(["ALL", "ACTIVE", "BANNED"]).default("ALL"),
  role: z.enum(["ALL", "BUYER", "SELLER", "ADMIN"]).default("ALL"),
  page: z.coerce.number().int().min(1).max(10_000).default(1),
  pageSize: z.coerce.number().int().min(1).max(50).default(20),
});

export const adminAuditQuerySchema = z.object({
  q: z.string().trim().max(80).optional(),
  action: z.string().trim().max(60).optional(),
  page: z.coerce.number().int().min(1).max(10_000).default(1),
  pageSize: z.coerce.number().int().min(1).max(50).default(20),
});

export const adminExportSchema = z.object({
  type: z.enum(["vehicles", "orders"], {
    errorMap: () => ({ message: "请选择导出数据类型" }),
  }),
  range: z.enum(["7d", "30d", "90d", "180d", "all"]).default("all"),
});

export type AdminModerateVehicleInput = z.infer<typeof adminModerateVehicleSchema>;
export type AdminManageUserInput = z.infer<typeof adminManageUserSchema>;
export type AdminVehiclesQueryInput = z.infer<typeof adminVehiclesQuerySchema>;
export type AdminUsersQueryInput = z.infer<typeof adminUsersQuerySchema>;
export type AdminAuditQueryInput = z.infer<typeof adminAuditQuerySchema>;
export type AdminExportInput = z.infer<typeof adminExportSchema>;
