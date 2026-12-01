# XJTLU 二手电动车平台 — UI 设计规范（v1）

> 适用范围：市场大厅、车辆详情、卖家工作台、管理员数据大盘。实现基线为 `src/app/globals.css` 的 `@theme inline` Token 与 `src/components/ui/*` 基础组件。本规范只做「克制、可信、学术」的浅色系统：**不做暗色模式，不使用蓝紫渐变、霓虹光晕、玻璃拟态等 AI 套路视觉**。

---

## 1. 设计原则

1. **信息优先**：颜色只用于表达状态与层级，不做装饰；一屏内强调色（brand / accent）面积 ≤ 10%。
2. **数字可信**：所有金额、KPI、计数、百分比统一 `tabular-nums`，右对齐，带单位与样本量 `n`。
3. **一致的语义**：同一状态在徽章、表格、图表中使用同一颜色（见 §3.2）。
4. **可访问**：正文对比度 ≥ 4.5:1；所有可交互元素有可见焦点环；状态不只靠颜色表达（徽章带文字、错误带文案）。

---

## 2. 色彩 Token（与 `globals.css` 严格一致）

| Token | 值 | Tailwind 类 | 用途 |
| :--- | :--- | :--- | :--- |
| `canvas` | `#f8fafc` | `bg-canvas` | 页面底色、次级按钮底、表头底 |
| `surface` | `#ffffff` | `bg-surface` | 卡片、表格、输入框、弹层 |
| `ink` | `#0f172a` | `text-ink` | 标题、正文、关键数字 |
| `muted` | `#475569` | `text-muted` | 辅助说明、表头、坐标轴标签 |
| `border` | `#e2e8f0` | `border-border` | 卡片描边、分割线、网格线 |
| `brand` | `#1e3a5f` | `bg-brand` / `text-brand` | 西浦深海蓝：主按钮、导航选中、主数据系列 |
| `brand-hover` | `#162d4a` | `hover:bg-brand-hover` | 主按钮悬停 |
| `accent` | `#0f766e` | `text-accent` | 强调青：在售/正向指标/第二数据系列 |
| `warning` | `#b45309` | `text-warning` | 警示琥珀：待确认、待核查、已预订 |
| `danger` | `#be123c` | `text-danger` | 危险玫红：错误、驳回、封禁、删除 |

**浅色底衍生规则**：语义色的浅底统一用透明度派生，不新增色值——徽章 `bg-{color}/8` + `border-{color}/15~25`；悬停底 `bg-canvas` 或 `bg-border/60`。

**禁止项**：`bg-gradient-*` 多色渐变、`purple/violet/indigo/fuchsia` 系、`dark:` 变体、大面积纯黑/纯色块背景。

---

## 3. 排版与数字

### 3.1 字体与字号层级

字体栈已在 `body` 定义（系统 UI + PingFang SC / 微软雅黑），不引入 Web 字体。

| 层级 | 类 | 场景 |
| :--- | :--- | :--- |
| Display | `text-3xl font-semibold tracking-tight` | 落地页 / 大盘页面标题（每页 ≤ 1 个） |
| H1 | `text-2xl font-semibold` | 页面标题 |
| H2 | `text-lg font-semibold` | 区块标题 |
| H3 / CardTitle | `text-base font-semibold` | 卡片、表单分组 |
| Body | `text-sm leading-relaxed` | 正文、表格单元格（默认） |
| Caption | `text-xs text-muted` | 辅助信息、时间、样本量 |
| KPI 数字 | `text-2xl sm:text-3xl font-semibold tabular-nums` | 指标卡主数字 |
| 价格（卡片） | `text-xl font-semibold tabular-nums text-ink` | 挂牌价 |

中文正文行高不低于 `leading-relaxed`（1.625）；单行标题使用 `leading-snug` 并配合 `line-clamp-2`。

### 3.2 数字强制规范

- **金额**：一律 `formatPrice()`（`¥1,680`，整数元）+ `tabular-nums`；表格内右对齐。原价使用 `text-muted line-through text-xs`。
- **KPI / 指标 / 计数 / 百分比 / 天数**：`tabular-nums`，百分比保留 1 位小数；环比上期基数 `< 5` 时只显示绝对增减（如「+3」），不显示百分比。
- **样本量**：所有统计结论旁标注 `n=38`（`text-xs text-muted tabular-nums`）；`n < 3` 显示「样本不足」。
- **日期**：统一 `Asia/Shanghai`，列表用 `formatDateTimeShanghai`，图表横轴用 `MM-DD`。

---

## 4. 布局与信息密度

### 4.1 断点与容器

- 容器：`mx-auto max-w-7xl px-4 sm:px-6 lg:px-8`，与顶部导航对齐。
- 间距阶梯：`gap-2 / 3 / 4 / 6 / 8`（8px 基线），区块间 `space-y-6`（大盘）或 `space-y-8`（展示页）。
- 圆角：卡片 `rounded-xl`，按钮/输入/徽章 `rounded-lg` / `rounded-md`。阴影仅用 1px 微阴影，不用大投影。

### 4.2 买家交易大厅 — 移动端优先卡片流

- 网格：`grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4`。
- 车辆卡片结构（自上而下）：4:3 封面图（`aspect-[4/3] object-cover`，左上角 `VehicleStatusBadge`）→ 标题（`line-clamp-2`）→ 价格行（挂牌价 + 划线原价 + 保值率）→ 属性标签（牌照 / 电池 / 车龄，最多 3 个 `Badge variant="neutral"`）→ 交割地标（`text-xs text-muted`）。
- 触控目标 ≥ 40px（`Button size="md"` 高 40px）；筛选栏在移动端折叠为底部抽屉或横向滚动 Chip。
- 加载态使用 `VehicleCardSkeleton`，数量与首屏卡片数一致，避免布局跳动。

### 4.3 卖家工作台 / 管理员大盘 — 桌面端优先高密度

- KPI 行：`grid grid-cols-2 gap-4 lg:grid-cols-3 xl:grid-cols-6`；每张 KPI 卡 = 标签（Caption）+ 主数字（KPI 数字）+ 变化量/样本量（Caption）。
- 图表区：`grid gap-4 lg:grid-cols-2`，趋势图可 `lg:col-span-2` 通栏。
- 数据表：
  - 表头 `bg-canvas text-xs font-medium text-muted`，行高 `h-11`，单元格 `px-3 text-sm`；
  - 行分隔 `divide-y divide-border`，悬停 `hover:bg-canvas`，不使用斑马纹；
  - 数字列右对齐 + `tabular-nums`；状态列使用语义徽章；操作列右对齐，使用 `Button variant="ghost" size="sm"`；
  - 小屏外包 `overflow-x-auto`，首列可 `sticky left-0 bg-surface`。
- 空数据：表格/图表内部使用 `EmptyState size="compact"`；整页空态使用默认尺寸并提供下一步操作。

---

## 5. 组件规范（`@/components/ui`）

| 组件 | 规则 |
| :--- | :--- |
| `Button` | `primary` 每个视图区域最多 1 个；`danger` 仅用于不可逆操作并配二次确认；异步提交统一传 `loading`（自动禁用 + `aria-busy`）。 |
| `Card*` | 内边距统一 `px-5`；需要分隔操作时使用 `CardFooter`（自带上边框）。 |
| `Badge` | `neutral / brand / accent / warning / danger / outline` 六种；业务状态必须使用语义包装组件，禁止手写颜色。 |
| `RoleBadge` 等 | 文案直接取自 `src/lib/constants/xjtlu.ts`，保证全站中文一致。 |
| `Input / Textarea / Select` | 错误态只通过 `aria-invalid="true"` 驱动（红色描边），并以 `aria-describedby` 关联 `FieldError` 的 `id`。 |
| `Skeleton*` | 形状与真实内容一致；遵守 `prefers-reduced-motion`。 |
| `EmptyState` | 图标（Lucide，`strokeWidth 1.75`）+ 一句标题 + 一句说明 + 可选操作。文案说明「为什么空」与「下一步做什么」。 |

**语义状态色映射（全站唯一来源：`badge.tsx`）**

| 状态 | 颜色 | 状态 | 颜色 |
| :--- | :--- | :--- | :--- |
| 在售中 `AVAILABLE` | accent | 待卖家确认 `PENDING` | warning |
| 已预订 `RESERVED` | warning | 已接受 `ACCEPTED` | accent |
| 已成交 `SOLD` | brand | 已完成交割 `COMPLETED` | brand |
| 已下架 `OFF_SHELF` | neutral | 已拒绝 `REJECTED` | danger |
| 定价待核查 `PENDING_REVIEW` | warning | 已取消 / 已超时 | neutral |
| 已驳回 `REJECTED` | danger | 正常展示 `APPROVED` | neutral |

**焦点环**：按钮 `outline-2 outline-offset-2 outline-brand`（危险按钮为 `outline-danger`）；输入框为 `border-brand` + 25% 透明外描边。禁止 `outline-none` 而不提供替代样式。

---

## 6. ECharts 可视化规范

图表统一通过 `src/components/charts/EChartBox.tsx` 渲染（按需引入 `echarts/core`，默认注入 `CHART_PALETTE` 与字体）。

### 6.1 配色顺序

`CHART_PALETTE = [#1e3a5f, #0f766e, #b45309, #be123c, #475569]`

- 系列 1 永远是 brand（成交额、主指标），系列 2 为 accent（成交量、正向指标），第 3 个起才使用 warning / muted。
- `danger` 只用于异常点、异常定价、负向指标，不作为普通分类色。
- 单一图表系列数 ≤ 5；更多分类（如 6 个品牌）时使用同一色相的透明度梯度或改为横向条形图排序。
- 面积图填充使用主色 8%–12% 透明度纯色，**不使用渐变**。

### 6.2 坐标轴与网格

```ts
const axisBase = {
  axisLine: { lineStyle: { color: "#e2e8f0" } },
  axisTick: { show: false },
  axisLabel: { color: "#475569", fontSize: 11 },
  splitLine: { lineStyle: { color: "#e2e8f0", type: "dashed" } },
  nameTextStyle: { color: "#475569", fontSize: 11 },
};
const gridBase = { left: 8, right: 16, top: 36, bottom: 8, containLabel: true };
```

- 金额轴标签使用 `¥` + 千分位（大于 1 万用 `1.2万`）；百分比轴固定 `0%–100%` 时显式设 `min/max`。
- 双轴图：左轴金额（brand），右轴数量（accent），轴名颜色与系列色对应；右轴 `splitLine.show = false` 避免双网格。
- 时间轴按 `Asia/Shanghai` 补齐缺失日期为 0，标签 `MM-DD`。

### 6.3 Tooltip 与图例

```ts
const tooltipBase = {
  trigger: "axis",
  backgroundColor: "#ffffff",
  borderColor: "#e2e8f0",
  borderWidth: 1,
  padding: [8, 12],
  textStyle: { color: "#0f172a", fontSize: 12 },
  extraCssText: "border-radius:8px;box-shadow:0 4px 12px rgba(15,23,42,0.08);font-variant-numeric:tabular-nums;",
  axisPointer: { type: "line", lineStyle: { color: "#94a3b8", type: "dashed" } },
};
const legendBase = { top: 0, right: 0, icon: "roundRect", itemWidth: 10, itemHeight: 10,
  textStyle: { color: "#475569", fontSize: 12 } };
```

- Tooltip 数值右对齐、带单位，并在末行附样本量 `n`。
- 图例放右上角；单系列图隐藏图例，在卡片标题中说明指标。

### 6.4 与卡片容器的统一

- 图表永远放在 `Card` 中：`CardHeader`（标题 + 一句口径说明 + 右侧时间范围切换 `7D/30D/90D/6M`）→ `CardContent`（`EChartBox height={280~320}`）。
- 图表背景透明（继承 `surface`），不设置 ECharts `title`，标题交给卡片。
- 加载中使用同高度 `Skeleton`；无数据使用 `EmptyState size="compact"`，不渲染空坐标轴。
- 每个图表必须设置 `ariaLabel`，描述图表主题与结论。

### 6.5 各核心图表约定

| 图表 | 规格 |
| :--- | :--- |
| 双轴趋势 | 柱（新增上架，muted 40%）+ 柱（成交量，accent）+ 折线（成交额，brand，`smooth: false`，`symbol: "none"`） |
| 车龄 × 保值率散点 | 点 brand 60% 透明，`symbolSize 8`；趋势拟合线 accent 虚线；按牌照分组时绿牌 = accent、无牌 = muted |
| 品牌价格箱线图 | 箱体 `surface` 填充 + brand 描边；异常值散点 danger |
| 校区供需 | 分组柱：供给 brand / 需求 accent；`barMaxWidth 24` |
| 转化漏斗 | 四段从 brand 到 brand 40% 透明的单色梯度，标签显示数量与环节转化率 |

---

## 7. 文案与图标

- 中文全角标点；数字与中文之间加空格（「车龄 12 个月」）。
- 按钮动词开头：「发起预约」「接受预约」「确认成交」「导出 CSV」。
- 图标统一 Lucide，尺寸跟随按钮（14/16/20px），线宽默认；图标不单独承载含义，必须配文字或 `aria-label`。
- 演示数据声明保留在页脚：「演示数据与图片仅作功能展示」。
