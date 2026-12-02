import { z } from "zod";

export const CAMPUS_ZONES = [
  "WENXING",
  "WENYUAN",
  "WENHUI",
  "WENCUI",
  "SUZHOU_CAMPUS",
  "TAICANG",
] as const;

const optionalContactWechat = z
  .string()
  .trim()
  .max(40, "微信号不能超过 40 个字符")
  .optional()
  .transform((v) => (v && v.length > 0 ? v : undefined));

const optionalContactPhone = z
  .string()
  .trim()
  .max(20, "手机号不能超过 20 个字符")
  .refine(
    (v) => v.length === 0 || /^[0-9+\-\s]{6,20}$/.test(v),
    "请输入有效的联系电话（6–20 位数字）",
  )
  .optional()
  .transform((v) => (v && v.length > 0 ? v : undefined));

export const registerSchema = z
  .object({
    email: z
      .string()
      .trim()
      .email("请输入有效的邮箱地址")
      .max(120, "邮箱长度不能超过 120 个字符"),
    password: z
      .string()
      .min(8, "密码至少需要 8 位字符")
      .max(100, "密码不能超过 100 个字符"),
    name: z
      .string()
      .trim()
      .min(2, "姓名至少 2 个字符")
      .max(30, "姓名不能超过 30 个字符"),
    campusZone: z.enum(CAMPUS_ZONES, {
      errorMap: () => ({ message: "请选择所属校区与常住公寓" }),
    }),
    accountType: z.enum(["buyer", "seller"], {
      errorMap: () => ({ message: "仅支持注册为买家或卖家" }),
    }),
    contactWechat: optionalContactWechat,
    contactPhone: optionalContactPhone,
  })
  .superRefine((data, ctx) => {
    if (data.accountType === "seller" && !data.contactWechat && !data.contactPhone) {
      ctx.addIssue({
        code: "custom",
        path: ["contactWechat"],
        message: "注册为卖家时，微信号和手机号至少填写一项",
      });
    }
  });

export const loginSchema = z.object({
  email: z.string().trim().email("请输入有效的邮箱地址").max(120),
  password: z.string().min(1, "请输入登录密码").max(100),
  role: z.enum(["BUYER", "SELLER"], {
    errorMap: () => ({ message: "请选择买家端或卖家端身份登录" }),
  }),
});

export const adminLoginSchema = z.object({
  email: z.string().trim().email("请输入有效的管理员邮箱").max(120),
  password: z.string().min(1, "请输入管理员密码").max(100),
});

export const switchRoleSchema = z.object({
  targetRole: z.enum(["BUYER", "SELLER"], {
    errorMap: () => ({ message: "仅支持切换买家端或卖家端视角" }),
  }),
});

export const enableSellerSchema = z
  .object({
    contactWechat: optionalContactWechat,
    contactPhone: optionalContactPhone,
    campusZone: z.enum(CAMPUS_ZONES).optional(),
  })
  .superRefine((data, ctx) => {
    if (!data.contactWechat && !data.contactPhone) {
      ctx.addIssue({
        code: "custom",
        path: ["contactWechat"],
        message: "开通卖家身份时，微信号和手机号至少填写一项",
      });
    }
  });

export type RegisterInput = z.infer<typeof registerSchema>;
export type LoginInput = z.infer<typeof loginSchema>;
export type AdminLoginInput = z.infer<typeof adminLoginSchema>;
export type SwitchRoleInput = z.infer<typeof switchRoleSchema>;
export type EnableSellerInput = z.infer<typeof enableSellerSchema>;
