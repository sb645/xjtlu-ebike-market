# XJTLU 二手电动车平台 — UI 设计规范（v2 · Midnight Showcase）

> 适用范围：全站（市场大厅、车辆详情、登录注册、买卖工作台、卖家 / 管理员数据大盘、错误页）。
> 实现基线：`src/app/globals.css`（Token 与关键帧）、`src/components/ui/*`（基础组件）、
> `src/components/motion/MotionPrimitives.tsx`（动效原语）、`src/components/brand/XjtluBrandMarks.tsx`（品牌资产）。
> v2 取代 v1「学术石板蓝」方案：以 **西交利物浦大学官方视觉识别（VI）** 为骨架，配合 21st.dev / Linear / Vercel 级别的
> 微交互与动效，同时保留 v1 的「数字可信、状态可读、可访问」底线。

---

## 1. 设计原则

1. **官方身份，克制表达**：西浦午夜蓝 `#010544` 是锚点，兰紫 `#CE57C1` 只做光（辉光、渐变高光、聚光灯），不做大面积底色。
2. **一处戏剧，处处安静**：每页最多一个 Midnight 展示面（Hero / 认证展示面板 / 页脚 / 行动横幅），其余为 Silk Alabaster 白卡。
3. **数字可信**：金额、KPI、计数一律 `tabular-nums` + 单位 + 样本量 `n`；动效不得改变数据含义（计数动画终值精确、折线平滑不越界）。
4. **动效服务于反馈**：进入编排、共享元素指示器、悬停聚光灯；不做无意义循环位移；全部尊重 `prefers-reduced-motion`。
5. **契约优先**：E2E 依赖的文案、角色、标签、`data-slot="card"` 与 DOM 结构（如卡片 `h3 + p`）属于接口，视觉改版不得改动（见 §10）。

---

## 2. 西浦官方品牌资产（`public/brand/*`）

| 资产 | 组件 | 适用底色 | 规则 |
| :--- | :--- | :--- | :--- |
| `xjtlu-header-logo.svg`（201×28，`#010544`） | `XjtluHeaderLogo` | **浅色**（页眉、白卡） | 高度 21–24px；右侧以 1px 渐隐分隔线接「二手电动车平台」副标 |
| `xjtlu-crest-light.svg`（207×37，白 + 午夜蓝细节） | `XjtluCrestLockup` | **仅深色** `#010544` | Hero、认证展示面板、页脚、404/错误面板；高度 28–40px |
| `xjtlu-20th.svg`（46.58×28，二十周年 2006–2026） | `Xjtlu20thMark` | 浅色原色 / 深色 `inverted` | 深色底用 `brightness-0 invert` 反白，透明度 ≥ 80% |
| 中心楼镂空肌理（自绘） | `CenterBuildingLattice` | 仅深色 | 以中心楼太湖石镂空立面为灵感：椭圆孔洞随流场旋转、在两处「孔洞」处放大，叠加晶体切面线；1px `non-scaling-stroke`，不透明度 6–9%，径向遮罩收边 |
| 环境光 | `MidnightAurora` | 仅深色 | 兰紫 / 皇家紫 / 校园碧三束径向光慢漂（18s），自带 `overflow-hidden` |

- 官方标识只允许等比缩放，**禁止**改色、描边、加阴影、裁切、旋转；深浅版本不可混用。
- 所有图片使用原生 `<img>`（不使用 `next/image`），装饰性重复标识需 `alt=""` + `aria-hidden`。
- 页脚保留声明：「西交利物浦大学学生非官方演示项目 · 演示数据与图片仅作功能展示，不代表官方立场」。
- 校训：*Light and Wings · 博学明道，笃行任事*（英文部分使用 `xj-gradient-text`）。

---

## 3. 色彩 Token（与 `globals.css @theme inline` 严格一致）

| Token | 值 | 用途 | 对比度（白底） |
| :--- | :--- | :--- | :--- |
| `canvas` | `#f7f6fb` | Silk Alabaster 页面底色（顶部叠加极淡兰紫 / 碧色漏光） | — |
| `surface` | `#ffffff` | 卡片、输入框、表格 | — |
| `ink` | `#090d2e` | 标题、正文、关键数字 | 18.9:1 |
| `muted` | `#4e5370` | 辅助说明、表头、坐标轴 | 7.5:1 |
| `border` | `#e4e2f0` | 薰衣草灰发丝线 | — |
| `brand` / `midnight` | `#010544` | **XJTLU Midnight Navy · Pantone 2766 C**：主按钮、价格、Midnight 展示面 | 19.0:1 |
| `brand-hover` | `#0c1366` | 主色悬停 | — |
| `orchid` | `#ce57c1` | **XJTLU Orchid Magenta · Pantone 252 C**：辉光、渐变、聚光灯（不作正文色） | 3.6:1 |
| `orchid-strong` | `#a3369a` | 兰紫文字（徽章、必填星号、错误码） | 5.9:1 |
| `iris` | `#6d28d9` | Royal Iris：焦点环、图标、次级强调文字 | 7.1:1 |
| `violet` | `#7c3aed` | 图表次序列 / 面积渐变 | — |
| `accent` | `#0d9488` | Campus Green-Plate Jade：在售 / 绿牌 / 认证 / 已解锁（填充、圆点、图表） | 3.7:1 |
| `accent-strong` | `#0f766e` | 碧色文字（徽章、通知、正向增量） | 5.5:1 |
| `warning` | `#b45309` | 待确认、待核查、已预订 | 5.0:1 |
| `danger` | `#be123c` | 错误、驳回、封禁、删除 | 6.2:1 |

**派生规则**：浅底统一透明度派生（`bg-{c}/8~10` + `border-{c}/20~25`）；文字永远落在 ≥ 4.5:1 的 `*-strong` / `iris` / `ink` 上。

**签名渐变**

| 名称 | 定义 | 场景 |
| :--- | :--- | :--- |
| 三色发丝线 `.xj-hairline` | `#010544 → #6d28d9 → #ce57c1 → #0d9488` | 页眉顶部 2px、认证卡 / 定价卡 / 边界卡顶边 |
| 辉光字 `.xj-gradient-text` | `#e48ad9 → #ce57c1 → #8b5cf6 → #2dd4bf` | **仅深色底** 的关键词高亮 |
| 深辉光字 `.xj-gradient-text-deep` | `#a3369a → #6d28d9 → #0f766e` | 浅色底标题高亮（AA） |
| 主按钮 | `linear-gradient(180deg, #121a78, #010544)` + 顶部 14% 白色内高光 | `Button variant="primary"`、当前页码、筛选滑块 |
| 头像环 | `conic-gradient(#010544, #6d28d9, #ce57c1, #0d9488)` | 页眉、卖家卡、个人中心头像 |

---

## 4. 排版

字体：系统栈（SF Pro / Segoe UI Variable / PingFang SC / 微软雅黑），**不引入 Web 字体**（构建离线可用）。

| 层级 | 类 | 场景 |
| :--- | :--- | :--- |
| Display | `text-[32px] sm:text-5xl font-semibold tracking-[-0.03em] leading-[1.06~1.12]` | 市场 Hero（每页 ≤ 1） |
| Page H1 | `text-[28px] sm:text-[32~36px] font-semibold tracking-[-0.02~-0.03em]` | 页面标题 |
| Eyebrow | `text-[11px] font-semibold uppercase tracking-[0.16em] text-muted` + 左侧 24px 兰紫→皇家紫短线 | 标题上方的双语栏目标识 |
| H2 | `text-xl / text-2xl font-semibold tracking-[-0.02em]` | 区块标题 |
| CardTitle | `text-[15px] font-semibold tracking-[-0.01em]` | 卡片 |
| KPI | `text-[26~32px] font-semibold tracking-[-0.03em] text-brand tabular-nums` | 指标卡主数字 |
| 价格（卡片 / 详情） | `text-[22px]` / `text-[34px] font-semibold text-brand tabular-nums` | 挂牌价 |
| Body / Caption | `text-sm leading-relaxed` / `text-xs text-muted` | 正文 / 辅助 |

---

## 5. 布局、圆角与高程

- 容器：`mx-auto max-w-7xl px-4 sm:px-6 lg:px-8`；区块间距 `space-y-6`（工作台 / 大盘）或 `space-y-10`（展示页）。
- 圆角：展示面 `rounded-3xl`（24px）· 卡片 `rounded-2xl`（16px）· 按钮 / 输入 `rounded-[10px]~xl` · 徽章 / 芯片 `rounded-full`。
- 高程（午夜蓝调阴影，不用纯黑）：
  - 卡片：`0 1px 2px rgba(1,5,68,.04), 0 8px 24px -12px rgba(1,5,68,.08)`
  - 悬停：`0 26px 48px -24px rgba(109,40,217,.5)`（带皇家紫色偏）
  - Midnight 展示面：`0 40px 90px -48px rgba(1,5,68,.9)`
- 玻璃：浅色 `bg-white/75~80 backdrop-blur-xl`（页眉、筛选坞）；深色 `.xj-glass-dark`（白 5.5% + 12% 白描边 + 内高光）。
- **防溢出**：`<main>` 带 `overflow-x-clip`；所有光晕 / 光束 / 肌理层自带 `overflow-hidden`；入场动画禁止水平位移。390px 视口下 `scrollWidth ≤ 395` 为硬指标。

---

## 6. 动效系统（`MotionPrimitives.tsx` + `globals.css`）

### 6.1 Token

| Token | 值 | 用途 |
| :--- | :--- | :--- |
| `EASE_OUT_EXPO` | `cubic-bezier(0.22, 1, 0.36, 1)` | 过渡、计数、图片交叉淡化 |
| `SPRING_SOFT` | `spring · stiffness 260 · damping 24` | 进入编排、面板显现、卡片抬升 |
| `SPRING_SNAPPY` | `spring · stiffness 420 · damping 32` | 共享元素滑块、筛选芯片 |
| `STAGGER` | `0.04s` | 兄弟元素错峰 |
| ECharts | `animationDuration 900 · cubicOut`，更新 600ms | 图表入场 / 切换 |

### 6.2 原语

| 原语 | 说明 | 用法要点 |
| :--- | :--- | :--- |
| `MotionProvider` | `<MotionConfig reducedMotion="user">`，包裹根布局 | 全局唯一 |
| `SpotlightCard` | 鼠标跟踪的径向聚光：兰紫→皇家紫→碧色光沿边框（遮罩 padding 环）流动 + 表面微光；弹簧抬升 3px | 光层 `pointer-events-none`；忽略触控 / 笔输入；**不得**设置 `data-slot="card"` |
| `BorderBeam` | 纯 CSS `@keyframes border-beam` + `offset-path: rect()` 的彗星光束 | `radius` 与宿主圆角一致；自带 `overflow-hidden`；减弱动效时隐藏 |
| `FadeInStagger` / `FadeInItem` | 父子变体编排，默认挂载即播（首屏），`inView` 时 `once + amount:"some"` | 只做 `opacity + y`，禁止 `x` 与 >1 的缩放 |
| `MotionSection` | 独立显现块，`trigger="mount"`（首屏）或 `"inView"`（滚动） | 市场卡片：前 4 张 `mount`，其余 `inView` |
| `Reveal` | 仅挂载的淡入上移，无退出阶段 | 标签页面板 / 切换内容；首屏传 `active={false}`，保证 SSR 不隐藏 |
| `SlidingTabPill` | `layoutId` 共享元素滑块（`SPRING_SNAPPY`），圆角经 style 传入以便缩放校正 | 仅渲染在选中项内；容器 `relative isolate`，滑块 `z-0`，标签 `relative z-10`；`layoutId` 由 `useId()` 派生 |
| `AnimatedNumber` | 计数器：首次进入视口从 0 递增，后续在新旧值间缓动；逐帧写入文本节点，不触发 React 重渲染 | 终值精确等于格式化结果；**不得**用于被精确读取并参与计算的计数（如「N 条」待核查数） |

### 6.3 CSS 关键帧

`xj-shimmer`（骨架屏扫光）· `xj-aurora`（环境光漂移 18s）· `xj-live-ping`（在售 / 已接受实时脉冲点）· `border-beam`（光束）· `xj-rise` / `xj-float`（备用）。
`.xj-shine` 为主按钮悬停高光扫过（仅 `@media (hover:hover)`）。

### 6.4 规则

1. 首屏（Hero、页眉、首行卡片、页面标题）用 **挂载动画**；滚动区块用 **一次性视口动画**，永远不会卡在 `opacity: 0`。
2. 被点击 / 读取的交互元素及其祖先不得有无限循环的位移 / 缩放（保证自动化 "stable" 判定与可用性）；循环动画只放在 `aria-hidden` 装饰子元素上。
3. 标签页切换不使用 `AnimatePresence` 退出动画，任何时刻 DOM 中只有一个 `tabpanel`。
4. `prefers-reduced-motion`：Framer 变换 / 布局动画降级为瞬时，CSS 光束 / 脉冲 / 漂移 / 扫光全部停止，计数直接显示终值。
5. 只在客户端组件中使用 Framer；服务端组件通过 `children` 组合客户端原语（禁止向客户端组件传函数 props）。

---

## 7. 组件规范（`@/components/ui`）

| 组件 | 变体 / 规则 |
| :--- | :--- |
| `Button` | `primary`（午夜蓝渐变 + 内高光 + 悬停扫光）· `secondary` · `outline` · `ghost` · `danger` · `light`（深色底主 CTA）· `glass`（深色底次 CTA）；按压 `active:scale-[0.98]`；`loading` 自动禁用 + `aria-busy`；`buttonVariants()` 已内置冲突合并 |
| `Card` | `default` · `interactive`（悬停抬升）· `showcase`（Midnight）· `flat`；圆角 16px；`CardFooter` 带浅底分隔；`data-slot="card"` 为稳定契约 |
| `Badge` | `neutral / brand / accent / orchid / iris / warning / danger / outline / midnight`；`dot` 静态点、`pulse` 实时脉冲点；`VehicleStatusBadge(AVAILABLE)` 与 `ReservationStatusBadge(ACCEPTED)` 自动脉冲 |
| `RoleBadge` | 买家视角 = brand · 卖家视角 = orchid · 管理员 = midnight；文案来自常量，页眉中首个出现的视角徽章必须可见 |
| `Input / Textarea / Select` | 10px 圆角 + 微阴影；聚焦 = 皇家紫描边 + 4px 兰紫光晕；错误态仅由 `aria-invalid` 驱动 |
| `Skeleton` | 扫光骨架（`tone="dark"` 用于 Midnight 面）；形状与真实布局一致 |
| `EmptyState` | 浮起的白色图标砖 + 顶部兰紫光斑；标题说明「为什么空」，操作说明「下一步」 |

**焦点环**：`outline-2 outline-offset-2 outline-iris`；深色底改 `outline-white`；危险按钮 `outline-danger`。

---

## 8. 页面模式

- **页眉**：粘性玻璃条（`bg-white/75 backdrop-blur-xl`）+ 顶部三色发丝线；官方横版标识 + 「二手电动车平台 / E-Bike Exchange · 2006–2026」；主导航为白色胶囊轨道 + `SlidingTabPill`，角色入口带碧色脉冲点；移动端抽屉 `AnimatePresence` 高度展开。
- **页脚**：Midnight 编辑式页脚（校徽锁定组合、校训、导航、二十周年玻璃牌、非官方声明）。
- **市场 Hero（`MarketHero`）**：全宽 Midnight 通栏 —— 左栏（校徽、实时交易大厅胶囊、辉光标题、白色 + 玻璃 CTA、三枚保障玻璃药丸「西浦邮箱实名 / 预约后解锁联系方式 / 校区与公寓地标验车」），右栏实时遥测（在售计数器 + 3 列实时成交指标入口 + 苏州/太仓两校区与文星/文缘/文荟/文萃/苏州教学区带标注比例分布条）。底部 2px 三色发丝线锚定。
- **筛选坞**：白色玻璃指令条，搜索 44px 高；激活筛选以弹簧芯片出现（`移除筛选：…` 无障碍名不变）。
- **车辆卡片**：`SpotlightCard` 包裹整卡链接；4:3 图悬停放大 1.04；左上状态（玻璃 + 脉冲）、右上图片数（午夜玻璃）；`h3` 标题后**紧跟** `p`「品牌 型号 · 车龄 N 个月」；午夜蓝价格、竞争力药丸（含趋势图标）、规格标签、虚线分隔的地标与卖家行。
- **认证页**：左 5 栏 Midnight 展示面板（`AuthShowcase`：校徽 + 二十周年、宣言、三张能力卡、校训引语），右 7 栏表单；移动端表单在前。登录身份切换为滑块分段控件；演示快捷填充：买家 = 碧色、卖家 = 兰紫、管理员 = 午夜蓝 + 琥珀钥匙。
- **工作台**：双语 eyebrow 标题 → `SpotlightCard` KPI 砖（计数器）→ 白色滑块分段标签 → 午夜蓝滑块状态筛选 → 卡片列表（`Reveal` 切换）。
- **数据大盘**：KPI 砖 + 计数器；时间范围为午夜蓝滑块单选组（`role="radio"`）；管理视图标签为渐变下划线滑块；图表卡左侧 4px 渐变竖条；表格卡 `overflow-hidden`、首列吸附。

---

## 9. ECharts 可视化规范

`CHART_PALETTE = [#010544, #0d9488, #ce57c1, #7c3aed, #d97706, #be123c, #4e5370]`

`CHART_COLORS`：`primary / brand`（同值 `#010544`）· `accent #0D9488` · `orchid #CE57C1` · `violet #7C3AED` · `warning #D97706` · `danger #BE123C` · `muted #4e5370` · `lavender #c9c5e3` · `ink / border / surface / pointer`。

- **填充**：柱体使用 `verticalGradient(top, bottom)`（供给 `#2a2f9e→#010544`、需求 / 成交 `#2dd4bf→#0d9488`、参考价兰紫→紫罗兰）；折线面积用 `areaGradient(violet, .22~.24)` 向轴渐隐。
- **折线**：允许 `smooth: 0.25`，但必须 `smoothMonotone: "x"`，确保曲线不在数据点之间越界（不出现虚假的负值或峰值）。
- **漏斗**：`#010544 → #2e1a8c → #6d28d9 → #ce57c1` 四段，前三段白字、末段 ink 字。
- **箱线图**：箱体皇家紫→午夜蓝淡渐变 + 午夜蓝描边；离群点 danger 带白描边；悬停兰紫高亮。
- **价格位置条**：Q1–Q3 兰紫 / 紫罗兰渐变圆头带、中位价午夜蓝刻度、本车标记（碧色 / 高于市场时 danger）带同色辉光。
- **Tooltip（磨砂）**：`backgroundColor rgba(255,255,255,0.96)`、`borderColor #e4e2f0`、`padding [10,14]`、`border-radius 14px`、`box-shadow 0 18px 40px -18px rgba(1,5,68,.35)`、`backdrop-filter: blur(10px)`、`tabular-nums`；行内色点为圆点，末行附样本量 `n`。
- 坐标轴、图例、网格沿用 `chartAxisBase / chartLegendBase / chartGridBase`（发丝线 `#e4e2f0`、标签 `#4e5370`）。每个图表必须有描述结论的 `ariaLabel`，容器 `role="img"`。

---

## 10. 无障碍与 E2E 契约（改版不可破坏）

- 区域：`region "在售车辆"`（h2 文本必须纯净）、`region "筛选与排序"`、`region "经营核心指标"`、`region "核心图表"`、`region "行情图表"`。
- 控件：品牌筛选 `combobox "品牌"`、芯片 `button "移除筛选：品牌：九号"`、登录 `tab "买家登录 / 卖家登录"` + 对应 `tabpanel`、`textbox "邮箱"`、`label "密码"`（页面 / 面板内唯一，禁止再出现含「密码」的 `aria-label`）、`button "以买家身份登录"`、`textbox "管理员邮箱"`、`button "登录管理后台"`、`radio "近 6 个月"`、`tab "审计日志"`、`button "通过上架"`、`button "导出车辆 CSV"`。
- 结构：车辆卡片 `h3 + p` 相邻且 `p` 以「品牌 型号 · 车龄」开头；卡片内「在售中」唯一；`[data-slot="card"]` 不得嵌套；`img[src^="/api/v1/images/"]` 每张上传图唯一、`input[type=file]` 唯一。
- 文本：页眉首个「买家视角 / 卖家视角」可见；`我的经营数据`、`全站数据大盘`、`实时定价建议`、`我的预约与收藏`、`当前为卖家视角`、`异常定价待核查预警`（「N 条」不做计数动画）、`HTTP 403 · 权限受限`、`统计口径：近 6 个月…`。
- 隐私：卖家联系方式只在 `viewer.unlockedContact` / 预约 `ACCEPTED` 分支渲染，成交后重新隐藏。
- 稳定性：无水合不一致（SSR 与首帧输出一致）、静态资源路径正确（任何 404 / console error 都会使 E2E 失败）。
