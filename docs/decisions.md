# 项目决策记录（ADR）

> 用于记录项目构思与开发过程中已拍板的架构、产品及技术选型决策，避免后续反复讨论或前后矛盾。完整冲刺执行细节见 [master-plan.md](./master-plan.md)。

## 关键决策清单

| 编号 | 决策主题 | 当前状态 | 选定方案摘要 | 决策日期 |
| :--- | :--- | :--- | :--- | :--- |
| ADR-001 | 前后端技术栈与单通道分层架构 | 已采纳 | Next.js（App Router）+ TS + RSC 直读 Service + 薄 REST `/api/v1/*` | 2026-12-01 |
| ADR-002 | 用户与卖家登录身份区分及 RBAC 权限模型 | 已采纳 | 单账号多能力 + 注册可选卖家 + 登录显式视角切换 + `activeRole` 硬约束 + `/admin/login` | 2026-12-01 |
| ADR-003 | 二手电动车单一预约实体与并发安全状态机 | 已采纳 | 单一 `Reservation` 实体 + 写优先事务/部分唯一索引锁车 + 惰性过期 + 异常定价入待核查队列 | 2026-12-01 |
| ADR-004 | 三层后台数据统计口径与 ECharts 可视化分析方案 | 已采纳 | 单一 Analytics Repository 实时 SQL 聚合 + 三层数据隔离 + ECharts 核心洞察图 + 因果种子 | 2026-12-01 |
| ADR-005 | 0 成本 Vercel 部署、PostgreSQL 与无原生依赖图片策略 | 已采纳 | Vercel + 免费 Neon Postgres + 静态 `public/seed-images/` + 纯 JS 去 EXIF 存入 Postgres 表 | 2026-12-01 |
| ADR-006 | 交付与展示方式调整（本机腾讯会议展示 + GitHub 提交） | 已采纳 | 无需云端部署，以本机启动 `http://localhost:3000` 屏幕共享演示与 GitHub 仓库链接交付为主 | 2026-12-02 |

---

## ADR-001：前后端技术栈与单通道分层架构
- **状态**：已采纳
- **日期**：2026-12-01
- **背景与问题**：本项目为 1 周冲刺周期的考核项目，需要在界面完成度、代码工程质量与明确可测的后端 API 边界之间取得最优平衡，同时防止 Next.js App Router 出现“页面请求自身 API”和“Server Actions 与 REST 混用”的双通道反模式。
- **可选方案**：
  - 方案 A：前后端分离（Vite + FastAPI/Express）— 接口边界直观，但双进程、跨域 Cookie 与双端类型维护会明显拖慢 1 周交付节奏。
  - 方案 B：Next.js 全栈 + 纯 Server Actions — 开发最快，但 Network 面板缺少规范 REST 状态码（`401`/`403`/`409`/`422`）展示。
  - 方案 C：Next.js（App Router）+ TypeScript + Tailwind + shadcn/ui + Zod，采取 **RSC 直读 Service + 写操作与图表走薄 REST `/api/v1/*`** 的单通道分层。
- **最终决定**：采用 **方案 C**。Service 层作为唯一业务、状态机与鉴权边界；SSR 页面读取（含 `searchParams` 筛选分页）由 RSC 直接调用 Service 并声明 `force-dynamic`；所有客户端写入与图表时间切换走薄 REST `/api/v1/*`（统一 `withApi` 包装器、标准状态码与 `{ error: { code, message, fieldErrors? } }` 错误体），配合 `Origin`/`Host` 校验与 `Content-Type` 检查防止 CSRF。
- **影响范围**：全站目录分层（`services/`、`app/api/v1/`、客户端 `apiFetch` 封装）及集成测试覆盖策略。

## ADR-002：用户与卖家登录身份区分及 RBAC 权限模型
- **状态**：已采纳
- **日期**：2026-12-01
- **背景与问题**：项目要求登录时明确区分普通用户与卖家身份，同时真实校园场景下同一名学生常常既购买又出售车辆；此外必须避免依赖前端字段或单一 Middleware 造成的越权与账号枚举风险。
- **可选方案**：
  - 方案 A：买家/卖家严格分离为互斥账号 — 无法应对“买家想卖车”问题。
  - 方案 B：单账号多能力（`canBuy: true`、`isSeller: boolean`、`isAdmin: boolean`）+ 注册可选买家/卖家 + 登录显式角色切换 + 数据库 `Session.activeRole` 硬约束 + 独立 `/admin/login`。
- **最终决定**：采用 **方案 B**。密码采用 `node:crypto` `scrypt` 哈希；会话通过数据库 `Session` 表保存随机 Token 的 SHA-256 哈希，Cookie `Secure` 标志按请求协议或环境变量决定（不绑定 `NODE_ENV`）；登录接口先验密码再验角色防止账号枚举；Service 层统一通过 `can(user, action, resource)` 实时查库并严格按 `activeRole` 隔离读写接口，敏感联系方式经 DTO 白名单裁剪。
- **影响范围**：`User` / `Session` 表结构、注册登录交互流程、`/admin/login`、权限策略模块与表驱动单测。

## ADR-003：二手电动车单一预约实体与并发安全状态机
- **状态**：已采纳
- **日期**：2026-12-01
- **背景与问题**：若同时维护“预约看车”与“下单交易”两套状态机，1 周内极易产生状态撕裂；同时需要防范恶意占车、并发抢单及过期预约误触发冲突（`409`）。
- **可选方案**：
  - 方案 A：分离的预约与订单两张表 — 状态转移复杂且与校园线下交割脱节。
  - 方案 B：单一 `Reservation` 实体 + 多买家可并发发起 `PENDING` + 卖家接受时事务内原子锁车与自动拒竞品。
- **最终决定**：采用 **方案 B**。在 `Vehicle` 上保留 `originalPrice`（购入原价）、`askingPrice`（挂牌价）与软删除 `deletedAt`；在 `Reservation` 上记录 `agreedPrice`（成交价快照）与 `expiresAt`。卖家接受预约时，事务首条语句先将过期 `ACCEPTED` 行置为 `EXPIRED` 并释放车辆，再通过条件 `updateMany` 与数据库部分唯一索引（`WHERE status = 'ACCEPTED'`）原子锁定车辆为 `RESERVED` 并自动拒绝其余 `PENDING` 请求，并发冲突返回 `409 Conflict`。接受后解锁双方联系方式，买家线下验车确认成交为 `SOLD`。定价显著偏离同类参考价（`<45%` 或 `>180%`）自动入管理员待核查队列。
- **影响范围**：`Vehicle` / `Reservation` 模型与迁移 SQL、事务锁车 Service、并发 `Promise.all` 集成测试。

## ADR-004：三层后台数据统计口径与 ECharts 可视化分析方案
- **状态**：已采纳
- **日期**：2026-12-01
- **背景与问题**：后台数据及分析是核心考核亮点，需确保指标口径严谨、图表具备深度业务洞察而非简单计数，并严格隔离不同身份的数据可见边界。
- **可选方案**：
  - 方案 A：Recharts 基础柱折图 + 前端写死模拟数据。
  - 方案 B：按需引入 `echarts/core` + 后端单一 Analytics Repository 实时 SQL 聚合（`Asia/Shanghai` 分桶、缺日补 0、`BigInt` 转换）+ 确定性因果模拟种子。
- **最终决定**：采用 **方案 B**。数据范围由服务端 Session 推导并划分为三层：公开校园行情（`n < 3` 显示样本不足）、卖家个人经营看板（含发布时实时定价建议）及管理员全站后台大盘。核心图表涵盖双轴时间趋势、**车龄 × 保值率散点趋势图**、**品牌价格箱线图**、校区供需对比、按 `(visitor, listing)` 去重且排除自浏览的转化漏斗，辅以规则自动洞察卡片与防公式注入/带 UTF-8 BOM 的 CSV 导出。种子数据以固定 PRNG 生成约 90 辆车、45 笔成交、6 个月跨度的动态因果数据。
- **影响范围**：Analytics Repository、埋点表与写入接口、ECharts 包装组件、手算对照组单测与种子脚本。

## ADR-005：0 成本 Vercel 部署、PostgreSQL 与无原生依赖图片策略
- **状态**：已采纳
- **日期**：2026-12-01
- **背景与问题**：项目需要在 0 成本条件下直接部署至 Vercel 提供公网可点击演示，而 Vercel Serverless 环境文件系统只读（SQLite 与本地 `uploads/` 无法持久化），且应避免 `sharp`/`bcrypt` 等跨平台原生二进制风险。
- **可选方案**：
  - 方案 A：SQLite + 本地 `storage/uploads/` — 仅适合本地演示，上 Vercel 会写失败。
  - 方案 B：PostgreSQL（Vercel 免费 Neon Postgres）+ 静态种子图（`public/seed-images/`）+ 纯 JS 去 EXIF 后将用户上传 JPEG 存入 Postgres `UploadedImage` 表。
- **最终决定**：采用 **方案 B**。数据库直接锁定 PostgreSQL（Prisma + Neon 免费层），彻底消除后期从 SQLite 迁移到 Postgres 的成本与方言差异；14–16 张静态种子图按车型映射放入 `public/seed-images/`（不用 Git LFS）；用户上传先经前端 Canvas 压缩，再由服务端约 40 行纯 JS 解析器验证 JPEG 魔数并剥离 `APP1`/`APP13`/`COM` 段（去除 EXIF/GPS，失败返 `422`）后存库，经 `/api/v1/images/[id]` 加 `nosniff` 与强缓存头输出。全程无需购买对象存储或引入原生图像处理依赖。
- **影响范围**：`prisma/schema.prisma`、迁移 SQL、上传与读取 Route Handler、`.env.example` 与 Vercel 部署配置。

## ADR-006：交付与展示方式调整（本机腾讯会议展示 + GitHub 提交）
- **状态**：已采纳
- **日期**：2026-12-02
- **背景与问题**：项目将通过腾讯会议在本机电脑上直接向指导老师共享屏幕演示，并通过 GitHub 仓库链接提交源码与文档，因此日常迭代与考核验收阶段无需继续维护或验证云端部署环境。
- **可选方案**：
  - 方案 A：持续维护并验证云端 Vercel 自动构建与线上域名。
  - 方案 B：保留 ADR-005 确立的跨平台本地可复现技术基线（PostgreSQL、静态 `public/seed-images/` 种子图及纯 JS 去 EXIF 存库），不再要求后续云端部署，工作流收敛为本机启动 `http://localhost:3000` 演示 + GitHub `main` 仓库交付。
- **最终决定**：采用 **方案 B**。保留 PostgreSQL、纯 JS JPEG 清洗及确定性 `db:seed` / `db:reset` 脚本以确保任意开发机都能一致启动复现；日常修改完成本地测试后直接推送 GitHub 即可，不再阻塞于云端部署等待或线上探活。
- **影响范围**：`README.md`、团队交付说明及后续迭代验收流程（`.env.example` 中的 `APP_URL="http://localhost:3000"`、`COOKIE_SECURE="auto"`、`DEMO_MODE="true"` 已与本地演示完全匹配）。

---

## 决策记录模板

在某项新决策确定后，按以下格式追加记录：

```markdown
## ADR-XXX：决策标题
- **状态**：已采纳 / 已替代
- **日期**：YYYY-MM-DD
- **背景与问题**：简述需要做决定的背景及约束条件。
- **可选方案**：列出评估过的方案及优缺点。
- **最终决定**：明确选定的方案及原因。
- **影响范围**：对目录结构、数据表、接口或页面流程的影响。
```
