# 西交利物浦大学二手电动车交易平台（XJTLU E-Bike Market）

面向西交利物浦大学（XJTLU）师生的校内二手电动车交易、严格身份隔离与多层次数据可视化分析平台。本项目使用 **Next.js App Router + TypeScript + Tailwind CSS + Framer Motion + Prisma（PostgreSQL）+ ECharts** 构建，支持**本机一键启动演示（适用于腾讯会议屏幕共享展示）**，完整源码与文档托管于 GitHub。

- **代码仓库（GitHub）**：<https://github.com/sb645/xjtlu-ebike-market>
- **本地演示地址**：`http://localhost:3000`（无需云端部署，克隆并启动即可完整体验）

---

## 一、快速体验与演示账号（`DEMO_MODE=true`）

登录页（`/login`）及管理后台入口（`/admin/login`）在演示模式下提供一键填充按钮，也可手动输入以下三类标准测试账号（通用密码：**`Xjtlu2026!`**）：

| 身份类型 | 登录入口 | 邮箱账号 | 默认 `activeRole` | 核心体验能力 |
| :--- | :--- | :--- | :--- | :--- |
| **买家演示账号** | `/login`（买家登录） | `buyer@student.xjtlu.edu.cn` | `BUYER` | 市场筛选、价格位置对比、收藏/取消收藏、发起预约、确认成交 |
| **卖家演示账号** | `/login`（卖家登录） | `seller@student.xjtlu.edu.cn` | `SELLER` | 车辆发布/编辑、客户端压缩与去 EXIF 上传入库、接受锁车、个人经营看板 |
| **管理员演示账号** | `/admin/login` | `admin@xjtlu.edu.cn` | `ADMIN` | 全站数据大盘、异常定价审核、用户封禁与即时会话吊销、审计日志、安全 CSV 导出 |

> 说明：普通师生采用**单账号多能力模型**（`canBuy` / `isSeller` / `isAdmin`），`seller@student.xjtlu.edu.cn` 同时具备买家与卖家能力，可在顶部导航一键切换当前会话的 `activeRole`；管理员账号与普通用户严格隔离。

---

## 二、核心技术亮点

1. **硬核身份隔离与防枚举认证**
   - 自研基于 Node 原生 `node:crypto`（`scrypt` 加盐哈希）与数据库 `Session` 表（随机 Token 的 SHA-256 摘要入库）的无第三方依赖认证方案。
   - 统一策略矩阵 `can(actor, action, resource)` 在所有 Service 入口实时核验数据库中的 `status` 与能力位，严禁 `BUYER` 调用发布端写接口、严禁 `SELLER` 预约或收藏他人车辆、严禁用户预约自己发布的车辆。
   - **Cookie 安全策略自适应**：依据请求真实协议或 `COOKIE_SECURE=auto` 设置 `Secure` 标志，兼顾公网 HTTPS 生产安全与本地 HTTP 评审验证。
   - 后台封禁用户时，同一事务内删除其全部活跃 `Session`，实现**会话级即时吊销**。

2. **并发安全单一预约状态机与联系方式条件脱敏**
   - 将看车预约与线下下单合并为单一 `Reservation` 实体，彻底消除双状态同步风险。
   - 卖家点击「接受预约并锁车」时，在 PostgreSQL 事务内先执行过期记录写前清理，再通过条件 `UPDATE Vehicle ... WHERE status = 'AVAILABLE'` 配合迁移 SQL 中的**部分唯一索引**（`CREATE UNIQUE INDEX "Reservation_one_accepted_per_vehicle" ON "Reservation" ("vehicleId") WHERE status = 'ACCEPTED'`），确保并发抢单下**至多 1 条预约成功锁定**，其余竞品请求自动标记 `REJECTED` 或返回 `409 Conflict`。
   - **姓名与联系方式双层脱敏**：默认列表与详情页面对交易双方仅展示脱敏姓名（如 `陈**`、`周**（教职工）`）并完全隔离微信号与手机号；仅在预约处于 `ACCEPTED` 且未超 48 小时有效期时对双方解锁真实姓名与校内联系方式，确认成交（`COMPLETED`）或超时/取消后自动收回重新脱敏。

3. **0 成本双层图片与纯 JS 去 EXIF/GPS 隐私清洗**
   - 预置 16 张校园实拍风格压缩静态种子图（`public/seed-images/`），零外部对象存储费用。
   - 用户自主上传图片先在浏览器端经 Canvas 压降至长边 ≤1200px、体积 ≤200KB JPEG，再经 `/api/v1/uploads` 运行纯 JS JPEG 段解析器（无需 `sharp` 原生二进制）**强制剥离 `APP1`（EXIF / GPS / XMP）、`APP13` 与 `COM` 段**，清洗后的二进制字节直接存入 PostgreSQL `UploadedImage` 表，经 `/api/v1/images/[id]` 配合 `nosniff` 响应头安全输出。

4. **三层真实 PostgreSQL 数据可视化看板与安全 CSV 导出**
   - **公开校园行情页（`/market/insights`）**：脱敏展示各品牌价格箱线图、苏州/太仓两校区与四大公寓供需比、绿牌/锂电保值率对比（样本量 `n < 3` 显式标注不足）。
   - **卖家个人经营看板（`/seller/dashboard`）**：展示本人车辆去重浏览（排除自浏览）、近 30 日转化趋势、挂牌价与同行基准对比及中位成交周期；发布/编辑页内嵌**实时定价建议卡片**。
   - **管理员全站后台（`/admin/dashboard`）**：6 个核心 KPI 卡片 + 5 张 ECharts 交互图表（7D/30D/90D/6M 双轴趋势、车龄×保值率散点拟合、品牌箱线图、两校区与四大公寓供需柱状图、去重转化漏斗）+ 规则自动洞察 + 异常定价审核台（低于同类中位 45% 或高于 180% 自动标为 `PENDING_REVIEW`）+ 账号状态管控 + 审计日志 + 带 **UTF-8 BOM 与防公式注入转义（CWE-1236）** 的车辆/订单 CSV 导出。

5. **XJTLU 官方视觉标识与高质感交互动效**
   - 集成西浦官方矢量校徽、中英文校名与建校二十周年（2006–2026）徽标（`public/brand/`），以午夜蓝 `#010544` × 兰花紫 `#CE57C1` 重塑全站视觉与深色 Bento 英雄区、分屏认证页及磨砂导航。
   - 基于 `framer-motion` 封装 **3D 倾斜聚光卡片（`TiltSpotlightCard`）**、流光边框（`BorderBeam`）、弹性滑块导航（`SlidingTabPill`）与数字滚动计数（`AnimatedNumber`）；详情页集成 **2.8× 真实光学悬停放大镜（`VehicleGallery`）** 与 **240° 价格定位表盘（`PricePositionChart`）**，并统一遵循系统 `prefers-reduced-motion` 无障碍偏好。

---

## 三、技术栈

- **应用框架**：Next.js 16.4.6（App Router，TypeScript 5.8 严格模式）、React 19.3
- **样式与动效**：Tailwind CSS v4、Framer Motion 14、`lucide-react`、XJTLU 定制组件与官方品牌矢量标识
- **数据层与校验**：Prisma 6.19.3、PostgreSQL（支持本地 PostgreSQL 或托管实例）、Zod 3.24
- **可视化与测试**：ECharts 6.1.0（按需加载 `echarts/core`）、Vitest 5.1（单元 + 真实 Postgres 并发/准确性集成测试）、Playwright（Chromium 四条黄金路径 E2E）

---

## 四、系统架构与数据库设计

### 4.1 单通道分层架构

```mermaid
flowchart TD
    Browser["Web 浏览器 / 移动端 (RSC + Client Components + ECharts)"]
    Pages["Next.js App Router SSR 页面 (force-dynamic)"]
    RestApi["薄 REST 接口 /api/v1/* (withApi: CSRF / Content-Type / Session / Zod)"]
    Services["唯一业务与权限边界 Services (policy.can + 事务状态机 + 审计日志)"]
    Repo["数据分析与仓储层 Analytics Repository (Asia/Shanghai 时区实时 SQL 聚合)"]
    DB[("PostgreSQL (8 张业务表 + Reservation 部分唯一索引)")]

    Browser -->|"页面访问与 URL searchParams 筛选"| Pages
    Browser -->|"写操作 / 动态图表 / 图片上传"| RestApi
    Pages -->|"直接调用 (无自请求)"| Services
    RestApi -->|"校验与错误映射 401/403/404/409/422"| Services
    Services --> Repo
    Services -->|"Prisma 事务读写"| DB
    Repo -->|"实时聚合查询"| DB
```

### 4.2 数据库 ER 关系图

```mermaid
erDiagram
    User ||--o{ Session : "owns"
    User ||--o{ Vehicle : "lists"
    User ||--o{ Reservation : "requests"
    User ||--o{ Favorite : "bookmarks"
    User ||--o{ UploadedImage : "uploads"
    User ||--o{ AnalyticsEvent : "triggers"
    User ||--o{ AuditLog : "performs"
    Vehicle ||--o{ Reservation : "receives"
    Vehicle ||--o{ Favorite : "has"
    Vehicle ||--o{ AnalyticsEvent : "tracks"

    User {
        string id PK
        string email UK
        string passwordHash
        string name
        boolean canBuy
        boolean isSeller
        boolean isAdmin
        CampusZone campusZone
        AccountStatus status
    }
    Session {
        string id PK
        string tokenHash UK
        string userId FK
        ActiveRole activeRole
        datetime expiresAt
    }
    Vehicle {
        string id PK
        string sellerId FK
        string brand
        string model
        int originalPrice
        int askingPrice
        int ageMonths
        BatteryType batteryType
        LicenseType licenseType
        CampusZone campusZone
        VehicleStatus status
        ModerationStatus moderationStatus
        datetime deletedAt
    }
    Reservation {
        string id PK
        string vehicleId FK
        string buyerId FK
        ReservationStatus status
        datetime scheduledAt
        int agreedPrice
        datetime expiresAt
        datetime completedAt
    }
    Favorite {
        string id PK
        string userId FK
        string vehicleId FK
    }
    AnalyticsEvent {
        string id PK
        AnalyticsEventType eventType
        string vehicleId FK
        string userId FK
        string visitorKey
        datetime createdAt
    }
    AuditLog {
        string id PK
        string actorId FK
        string action
        string targetType
        string targetId
    }
    UploadedImage {
        string id PK
        string uploaderId FK
        string mimeType
        int sizeBytes
        bytes data
    }
```

> 核心约束：迁移 SQL 在 `Reservation` 表上附加部分唯一索引 `CREATE UNIQUE INDEX "Reservation_one_accepted_per_vehicle" ON "Reservation" ("vehicleId") WHERE "status" = 'ACCEPTED'`，从数据库内核层彻底杜绝同一车辆同时存在两条生效接受预约。

---

## 五、核心分析指标口径说明

| 指标名称 | 计算口径与统计规则 |
| :--- | :--- |
| **撮合成交额（GMV）** | 平台不经手资金，统计所选周期内 `status = 'COMPLETED'` 订单的最终 `agreedPrice` 快照总和（后续修改车辆挂牌价不污染历史口径） |
| **中位成交周期（天）** | 对成交车辆计算 `(completedAt - createdAt)` 天数的中位数，降低极端长尾对平均值的影响 |
| **30 天售出率（队列口径）** | 统计入库已满 30 天的上架队列中在 30 天内成交的比例，避免近期刚上架车辆拉低整体转化率（消除幸存者偏差） |
| **去重转化漏斗** | 按 `(visitorKey, vehicleId)` 去重统计 `浏览 → 收藏 → 发起预约 → 成交`，且显式排除卖家浏览自己发布车辆的记录 |
| **极小基数环比规则** | 上期对比基数 `< 5` 时仅展示绝对增减量而不计算百分比，避免出现失真误导（如 `+400%`） |
| **四级参考定价与异常阈值** | 剔除评估车辆本身，依次按 `同品牌且±6个月车龄 (n≥3) → 同品牌 → 全站相近车龄` 计算 Q1 / 中位数 / Q3；挂牌价 `< 同类中位 45%` 或 `> 180%` 自动进入管理员待核查队列 |
| **时间分桶标准** | 全站趋势与卖家近 30 日走势严格按 `Asia/Shanghai` 时区日期分桶，无数据日期自动补 `0` |

---

## 六、本地启动与测试指南

### 6.1 环境准备与一键启动

1. 安装依赖（Node.js `>= 20` 与 PostgreSQL 15+）：
   ```bash
   npm install
   ```
2. 配置环境变量（填入可访问的 PostgreSQL `DATABASE_URL` 与 `DIRECT_URL`）：
   ```bash
   cp .env.example .env
   ```
3. 执行数据库迁移与确定性演示种子填充（生成 60 位师生/管理员含 2 个封禁治理样本、360 辆电动车含 12 条待核查异常预警、260 条预约含 185 笔历史成交、500 条收藏、6,140 条埋点事件、439 条审计日志）：
   ```bash
   npx prisma migrate deploy
   npm run db:seed
   ```
4. 启动开发服务器或生产构建服务：
   ```bash
   npm run dev
   # 或运行生产构建预览
   npm run build && npm run start
   ```
5. 需要随时将数据库复位为标准初始演示状态时：
   ```bash
   npm run db:reset
   ```

### 6.2 腾讯会议现场演示快捷步骤

- 已完成依赖安装与数据库初始化的本机无需云端部署，演示前直接启动本地生产服务并在浏览器打开 `http://localhost:3000` 共享屏幕即可：
  ```bash
  npm run start
  # 若需边改代码边演示，也可使用：npm run dev
  ```
- 若正式向老师演示前刚彩排过写入操作，运行一次种子重置即可在约 2 秒内还原为标准初始演示数据：
  ```bash
  npm run db:seed
  # 如需连同迁移校验一并重置：npm run db:reset
  ```

### 6.3 自动化验证矩阵

本项目包含完整的静态检查、单元测试、真实 PostgreSQL 并发/准确性集成测试与 Playwright 真浏览器端到端验证：

| 检查命令 | 覆盖内容 | 验证结果 |
| :--- | :--- | :--- |
| `npm run lint` | Next.js + TypeScript ESLint 全仓规则检查 | **0 errors** |
| `npm run typecheck` | TypeScript `tsc --noEmit` 全项目类型检查 | **通过** |
| `npm test` | 12 个单元测试文件 + 2 个真实 PostgreSQL 集成测试文件（含姓名白名单脱敏边界、图表 Tooltip HTML 转义防 XSS、5 路 `Promise.all` 并发抢接锁车仅 1 成功其余 `409`、EXIF/GPS 剥离入库回读、手算卖家与管理员实时看板准确性、封禁即时吊销会话与防公式注入 CSV） | **14 个测试文件 / 133 项测试全部通过（0 跳过）** |
| `npm run build` | `prisma generate && next build` 全站路由生产构建 | **通过** |
| `npm run test:e2e` | Playwright Chromium 真实浏览器四条黄金路径 E2E（筛选/响应式、上传发布到成交与联系方式锁闭链路、大盘 ECharts 与 BOM CSV 下载、视角边界一键切换） | **4 / 4 全部通过** |

---

## 七、3 分钟考核现场演示脚本

1. **0:00 – 0:40｜市场大厅与价格透明度**：打开首页，按品牌「九号」与「文星公寓」（或「苏州校区（全部）」）筛选；点击任意在售车辆进入详情页，展示同款车价分布位置图、5 项西浦交割验车清单，并指出页面中**卖家的微信与手机号尚未公开**。
2. **0:40 – 1:30｜卖家去 EXIF 上传与并发锁车闭环**：在 `/login` 使用「卖家演示账号」一键登录；打开 `/seller/dashboard` 展示个人 30 日转化与定价对比；点击「发布车辆」，上传照片展示前端压图与**自动去除 EXIF/GPS 隐私元数据**以及右侧**实时定价建议卡**；切回买家账号点击收藏并发起看车预约，再切回卖家工作台点击「接受预约并锁车」。
3. **1:30 – 2:15｜联系信息条件解锁与成交快照**：买家打开 `/reservations` 展示卖家微信号与手机号此时已解锁；填写实际成交价点击「确认成交」，车辆状态流转为「已成交」且联系方式重新收回脱敏。
4. **2:15 – 3:00｜管理员全站数据大盘与治理闭环**：进入 `/admin/login` 使用「管理员演示账号」登录，在 `/admin/dashboard` 切换 `30D / 6M` 展示 5 张实时聚合 ECharts 图表、车龄×保值率散点与自动洞察卡片；演示对「异常定价待核查预警」记录一键审核通过、在「用户管理」与「审计日志」中查看全链路审计留痕，并点击**「导出车辆 CSV」**展示带 UTF-8 BOM 且防止表格公式注入的报表文件。
