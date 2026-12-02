import type { AnalyticsEventType } from "@prisma/client";
import { formatDateKeyShanghai } from "@/lib/utils";
import type {
  AgeRetentionPointDto,
  CampusSupplyDemandItemDto,
  FunnelStepDto,
  InsightCardDto,
  KpiDeltaDto,
  TrendPointDto,
} from "@/types/analytics";
import type { PriceReferenceDto } from "@/types/market";

const DAY_MS = 86_400_000;

export function computePercentile(sortedAsc: number[], p: number): number | null {
  if (sortedAsc.length === 0) return null;
  const index = (sortedAsc.length - 1) * p;
  const lower = Math.floor(index);
  return sortedAsc[lower] + (sortedAsc[Math.ceil(index)] - sortedAsc[lower]) * (index - lower);
}

export function computeMedian(values: number[]): number | null {
  return computePercentile([...values].sort((a, b) => a - b), 0.5);
}

export function computeBoxplotStats(values: number[]): {
  sampleSize: number;
  insufficient: boolean;
  stats: [number, number, number, number, number] | null;
  medianPrice: number | null;
  avgPrice: number | null;
  outliers: number[];
} {
  const sampleSize = values.length;
  if (sampleSize < 3) {
    return { sampleSize, insufficient: true, stats: null, medianPrice: null, avgPrice: null, outliers: [] };
  }

  const sorted = [...values].sort((a, b) => a - b);
  const q1 = computePercentile(sorted, 0.25)!;
  const medianPrice = computePercentile(sorted, 0.5)!;
  const q3 = computePercentile(sorted, 0.75)!;
  const spread = 1.5 * (q3 - q1);
  const inliers = sorted.filter((value) => value >= q1 - spread && value <= q3 + spread);
  const outliers = sorted.filter((value) => value < q1 - spread || value > q3 + spread);

  // With interpolated quartiles the nearest inlier can already be inside the box.
  return {
    sampleSize,
    insufficient: false,
    stats: [Math.min(q1, inliers[0]), q1, medianPrice, q3, Math.max(q3, inliers.at(-1)!)],
    medianPrice,
    avgPrice: values.reduce((sum, value) => sum + value, 0) / sampleSize,
    outliers,
  };
}

export function computeLinearRegression(points: Array<{ x: number; y: number }>): {
  trendLine: Array<[number, number]>;
  slopePerMonth: number | null;
} {
  if (points.length < 2) return { trendLine: [], slopePerMonth: null };

  let minX = points[0].x;
  let maxX = points[0].x;
  let sumX = 0;
  let sumY = 0;
  for (const { x, y } of points) {
    minX = Math.min(minX, x);
    maxX = Math.max(maxX, x);
    sumX += x;
    sumY += y;
  }
  if (minX === maxX) return { trendLine: [], slopePerMonth: null };

  const meanX = sumX / points.length;
  const meanY = sumY / points.length;
  let covariance = 0;
  let variance = 0;
  for (const { x, y } of points) {
    covariance += (x - meanX) * (y - meanY);
    variance += (x - meanX) ** 2;
  }
  const slopePerMonth = covariance / variance;
  const predict = (x: number) => Math.round((meanY + slopePerMonth * (x - meanX)) * 100) / 100;

  return { trendLine: [[minX, predict(minX)], [maxX, predict(maxX)]], slopePerMonth };
}

function toPercent(numerator: number, denominator: number): number | null {
  return denominator === 0 ? null : Math.round((numerator / denominator) * 1000) / 10;
}

export function computeKpiDelta(current: number, previous: number | null): KpiDeltaDto {
  if (previous === null) {
    return { current, previous, absoluteDelta: null, percentDelta: null, smallBase: false };
  }
  const absoluteDelta = current - previous;
  const smallBase = previous < 5;
  return {
    current,
    previous,
    absoluteDelta,
    smallBase,
    percentDelta: smallBase ? null : toPercent(absoluteDelta, previous),
  };
}

export function computeTieredPriceReference(
  target: { id: string; brand: string; ageMonths: number; askingPrice: number },
  peerPool: ReadonlyArray<{ id: string; brand: string; ageMonths: number; price: number }>,
): PriceReferenceDto {
  const peers = peerPool.filter(({ id }) => id !== target.id);
  const byAge = peers.filter(({ ageMonths }) => Math.abs(ageMonths - target.ageMonths) <= 6);
  const tiers = [
    ["BRAND_AGE", byAge.filter(({ brand }) => brand === target.brand)],
    ["BRAND_ONLY", peers.filter(({ brand }) => brand === target.brand)],
    ["AGE_BAND", byAge],
  ] as const;

  const match = tiers.find(([, group]) => group.length >= 3);
  if (!match) {
    return {
      sampleSize: peers.length,
      tier: "INSUFFICIENT",
      medianPrice: null,
      q1Price: null,
      q3Price: null,
      minPrice: null,
      maxPrice: null,
      diffPercent: null,
      label: "INSUFFICIENT",
      peerPrices: [],
    };
  }

  const [tier, group] = match;
  const peerPrices = group.map(({ price }) => price).sort((a, b) => a - b);
  const medianPrice = Math.round(computePercentile(peerPrices, 0.5)!);
  const diffPercent = medianPrice > 0
    ? Math.round(((target.askingPrice - medianPrice) / medianPrice) * 100)
    : null;
  let label: PriceReferenceDto["label"] = "FAIR";
  if (diffPercent === null) label = "INSUFFICIENT";
  else if (diffPercent <= -8) label = "GREAT_DEAL";
  else if (diffPercent >= 12) label = "ABOVE_MARKET";

  return {
    sampleSize: peerPrices.length,
    tier,
    medianPrice,
    q1Price: computePercentile(peerPrices, 0.25),
    q3Price: computePercentile(peerPrices, 0.75),
    minPrice: peerPrices[0],
    maxPrice: peerPrices.at(-1)!,
    diffPercent,
    label,
    peerPrices,
  };
}

export function zeroFillShanghaiDailySeries(
  startDate: Date,
  endDate: Date,
  rawMap: Map<string, { listings: number; completedDeals: number; facilitatedGmv: number }>,
): TrendPointDto[] {
  if (startDate > endDate) return [];
  // UTC midnights stand in for calendar labels, so the host time zone never affects iteration.
  const end = Date.parse(formatDateKeyShanghai(endDate));
  const series: TrendPointDto[] = [];
  for (let day = Date.parse(formatDateKeyShanghai(startDate)); day <= end; day += DAY_MS) {
    const date = new Date(day).toISOString().slice(0, 10);
    const row = rawMap.get(date);
    series.push({
      date,
      listings: Number(row?.listings ?? 0),
      completedDeals: Number(row?.completedDeals ?? 0),
      facilitatedGmv: Number(row?.facilitatedGmv ?? 0),
    });
  }
  return series;
}

const FUNNEL_STEPS = [
  { eventType: "VIEW_LISTING", key: "VIEW", label: "去重商品浏览" },
  { eventType: "FAVORITE", key: "FAVORITE", label: "去重收藏" },
  { eventType: "CREATE_RESERVATION", key: "RESERVATION", label: "去重发起预约" },
  { eventType: "COMPLETE_DEAL", key: "COMPLETED", label: "去重完成成交" },
] as const;

export function computeDeduplicatedFunnel(
  events: ReadonlyArray<{
    eventType: AnalyticsEventType;
    vehicleId: string | null;
    visitorKey: string;
    userId: string | null;
  }>,
  vehicleSellerMap: ReadonlyMap<string, string>,
): FunnelStepDto[] {
  const pairsByType = new Map<AnalyticsEventType, Set<string>>(
    FUNNEL_STEPS.map(({ eventType }) => [eventType, new Set<string>()]),
  );
  for (const { eventType, vehicleId, visitorKey, userId } of events) {
    if (vehicleId === null || (userId && vehicleSellerMap.get(vehicleId) === userId)) continue;
    pairsByType.get(eventType)?.add(JSON.stringify([visitorKey, vehicleId]));
  }

  const counts = FUNNEL_STEPS.map(({ eventType }) => pairsByType.get(eventType)!.size);
  return FUNNEL_STEPS.map(({ key, label }, index) => ({
    key,
    label,
    count: counts[index],
    conversionFromPrev: index === 0 ? null : toPercent(counts[index], counts[index - 1]),
    conversionFromTop: toPercent(counts[index], counts[0]),
  }));
}

export function buildAutoInsights(input: {
  ageRetentionPoints: AgeRetentionPointDto[];
  campusSupplyDemand: CampusSupplyDemandItemDto[];
  completedDealsWithCompetitiveRatio: Array<{ daysToSell: number; priceRatio: number }>;
  pendingAnomalyCount: number;
}): InsightCardDto[] {
  const plateGroups = (points: AgeRetentionPointDto[]) => ({
    green: points.filter(({ licenseType }) => licenseType === "GREEN_PLATE"),
    noPlate: points.filter(({ licenseType }) => licenseType === "NO_PLATE"),
  });
  const younger = plateGroups(input.ageRetentionPoints.filter(({ ageMonths }) => ageMonths <= 24));
  const useYounger = younger.green.length >= 3 && younger.noPlate.length >= 3;
  const { green, noPlate } = useYounger ? younger : plateGroups(input.ageRetentionPoints);
  const plateSampleSize = green.length + noPlate.length;
  let plateSummary = `正式绿牌组 ${green.length} 辆、无牌组 ${noPlate.length} 辆，每组至少需要 3 辆才能比较中位保值率。`;
  let plateHighlight = "样本不足";
  if (green.length >= 3 && noPlate.length >= 3) {
    const greenMedian = computeMedian(green.map(({ retentionRate }) => retentionRate))!;
    const noPlateMedian = computeMedian(noPlate.map(({ retentionRate }) => retentionRate))!;
    const difference = ((greenMedian - noPlateMedian) * 100).toFixed(1);
    plateHighlight = `${Number(difference) > 0 ? "+" : ""}${difference} 个百分点`;
    const scope = useYounger ? "车龄不超过 24 个月的成交样本中" : "全车龄成交样本中";
    plateSummary = `${scope}，正式绿牌组（${green.length} 辆）的中位保值率为 ${(greenMedian * 100).toFixed(1)}%，无牌组（${noPlate.length} 辆）为 ${(noPlateMedian * 100).toFixed(1)}%。`;
  }

  const demandRatio = (campus: CampusSupplyDemandItemDto) =>
    campus.totalDemand / Math.max(campus.activeSupply, 1);
  const busiest = [...input.campusSupplyDemand].sort((a, b) =>
    demandRatio(b) - demandRatio(a) || b.totalDemand - a.totalDemand,
  )[0];

  const competitive = input.completedDealsWithCompetitiveRatio
    .filter(({ priceRatio }) => priceRatio <= 0.95).map(({ daysToSell }) => daysToSell);
  const premium = input.completedDealsWithCompetitiveRatio
    .filter(({ priceRatio }) => priceRatio >= 1.05).map(({ daysToSell }) => daysToSell);
  const competitiveMedian = computeMedian(competitive);
  const premiumMedian = computeMedian(premium);
  let pricingSummary = `低于参考价至少 5% 的成交有 ${competitive.length} 笔，高于参考价至少 5% 的成交有 ${premium.length} 笔，样本不足以比较两组成交周期。`;
  let pricingHighlight = "样本不足";
  if (competitiveMedian !== null && premiumMedian !== null) {
    pricingSummary = `挂牌价低于参考价至少 5% 的车辆（${competitive.length} 笔），中位成交周期为 ${competitiveMedian.toFixed(1)} 天。挂牌价高于参考价至少 5% 的车辆（${premium.length} 笔）为 ${premiumMedian.toFixed(1)} 天。`;
    pricingHighlight = `相差 ${Math.abs(premiumMedian - competitiveMedian).toFixed(1)} 天`;
  }

  const insights: InsightCardDto[] = [
    {
      id: "plate-retention", tone: "brand", title: "绿牌与保值率",
      summary: plateSummary, sampleSize: plateSampleSize, metricHighlight: plateHighlight,
    },
    {
      id: "campus-demand", tone: "accent", title: "校区供需",
      summary: busiest?.totalDemand
        ? `${busiest.label}的需求供给比最高，记录了 ${busiest.reservationDemand} 次预约和 ${busiest.favoriteDemand} 次收藏，当前在售 ${busiest.activeSupply} 辆。`
        : "当前统计周期内，各校区暂无预约或收藏需求。",
      sampleSize: busiest?.totalDemand ?? 0,
      metricHighlight: busiest?.totalDemand ? `${demandRatio(busiest).toFixed(1)} 倍` : "暂无需求",
    },
    {
      id: "pricing-velocity", tone: "brand", title: "定价与成交速度",
      summary: pricingSummary, sampleSize: competitive.length + premium.length, metricHighlight: pricingHighlight,
    },
  ];

  if (input.pendingAnomalyCount > 0) {
    insights.push({
      id: "pending-anomalies", tone: "warning", title: "异常定价待核查",
      summary: `有 ${input.pendingAnomalyCount} 辆车的挂牌价触发异常规则，等待管理员核查。`,
      sampleSize: input.pendingAnomalyCount, metricHighlight: `${input.pendingAnomalyCount} 辆`,
    });
  }
  return insights;
}
