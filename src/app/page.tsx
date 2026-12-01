import type { EChartsCoreOption } from "echarts/core";
import { ShieldCheck, BarChart3, LockKeyhole, MapPin } from "lucide-react";
import { EChartBox } from "@/components/charts/EChartBox";
import { CAMPUS_ZONE_LABELS } from "@/lib/constants/xjtlu";

const SPIKE_CHART_OPTION: EChartsCoreOption = {
  tooltip: {
    trigger: "axis",
  },
  legend: {
    bottom: 0,
    textStyle: { color: "#475569", fontSize: 12 },
  },
  grid: {
    top: 24,
    right: 20,
    bottom: 44,
    left: 44,
  },
  xAxis: {
    type: "category",
    data: [
      CAMPUS_ZONE_LABELS.SIP_NORTH,
      CAMPUS_ZONE_LABELS.SIP_SOUTH,
      CAMPUS_ZONE_LABELS.WENXING_WENCUI,
      CAMPUS_ZONE_LABELS.HANLIN_DUSHU,
      CAMPUS_ZONE_LABELS.TAICANG,
    ],
    axisLine: { lineStyle: { color: "#e2e8f0" } },
    axisLabel: { color: "#475569", fontSize: 11 },
  },
  yAxis: {
    type: "value",
    splitLine: { lineStyle: { color: "#e2e8f0", type: "dashed" } },
    axisLabel: { color: "#475569", fontSize: 11 },
  },
  series: [
    {
      name: "在售供给（示例）",
      type: "bar",
      barMaxWidth: 24,
      data: [18, 26, 22, 14, 10],
      itemStyle: { borderRadius: [4, 4, 0, 0] },
    },
    {
      name: "预约意向（示例）",
      type: "line",
      smooth: true,
      data: [24, 39, 31, 19, 12],
    },
  ],
};

const PHASE_FEATURES = [
  {
    icon: LockKeyhole,
    title: "显式身份区分与硬权限约束",
    detail:
      "支持买家 / 卖家显式登录切换与独立管理员入口，基于 DB Session + activeRole 策略矩阵隔离操作边界。",
  },
  {
    icon: ShieldCheck,
    title: "并发安全锁车与去 EXIF 上传",
    detail:
      "事务写优先 + 部分唯一索引保障零重订；纯 JS 解析器剥离 JPEG GPS/EXIF 元数据后入库。",
  },
  {
    icon: BarChart3,
    title: "三层实时数据与业务洞察",
    detail:
      "内置公开校园行情、卖家经营看板与管理员分析大盘（保值散点、品牌箱线图、去重漏斗与安全导出）。",
  },
  {
    icon: MapPin,
    title: "西浦五区地标与线下验车清单",
    detail:
      "覆盖园区南北校、文星文萃、翰林独墅湖与太仓校区，提供车架号/绿牌过户与智能解绑清单。",
  },
];

export default function HomePage() {
  return (
    <div className="mx-auto max-w-7xl px-4 py-10 sm:px-6 lg:px-8">
      <section className="rounded-2xl border border-border bg-surface p-6 shadow-xs sm:p-10">
        <div className="max-w-3xl">
          <span className="inline-flex items-center rounded-full border border-brand/20 bg-brand/5 px-3 py-1 text-xs font-medium text-brand">
            Phase 0 工程骨架已就绪 · 零成本 Vercel + Neon PostgreSQL 架构
          </span>
          <h1 className="mt-4 text-2xl font-bold tracking-tight text-ink sm:text-4xl">
            西交利物浦大学二手电动车交易与分析平台
          </h1>
          <p className="mt-3 text-sm leading-relaxed text-muted sm:text-base">
            围绕校内真实用车与交割场景打造：清晰区分买家、卖家与管理员登录身份，提供并发安全的预约锁车流程，并通过服务端实时聚合呈现多维校园二手车行情与经营分析。
          </p>
        </div>

        <div className="mt-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {PHASE_FEATURES.map((item) => {
            const Icon = item.icon;
            return (
              <div
                key={item.title}
                className="rounded-xl border border-border bg-canvas/70 p-4"
              >
                <Icon className="h-5 w-5 text-brand" />
                <h2 className="mt-3 text-sm font-semibold text-ink">
                  {item.title}
                </h2>
                <p className="mt-1.5 text-xs leading-relaxed text-muted">
                  {item.detail}
                </p>
              </div>
            );
          })}
        </div>
      </section>

      <section
        id="market-preview"
        className="mt-8 rounded-2xl border border-border bg-surface p-6 shadow-xs"
      >
        <div className="flex flex-col justify-between gap-2 sm:flex-row sm:items-center">
          <div>
            <h2 className="text-base font-semibold text-ink">
              ECharts 按需渲染验证（各校区供需概览预览）
            </h2>
            <p className="text-xs text-muted">
              当前为 Phase 0 骨架验证图表；接入 Phase 1–2 数据库种子后将由后端 SQL 实时聚合驱动。
            </p>
          </div>
          <span className="tabular-nums rounded-md bg-accent/10 px-2.5 py-1 text-xs font-medium text-accent">
            ECharts Core · Canvas
          </span>
        </div>

        <div className="mt-4">
          <EChartBox
            option={SPIKE_CHART_OPTION}
            height={280}
            ariaLabel="西浦各校区二手电动车供需预览图表"
          />
        </div>
      </section>
    </div>
  );
}
