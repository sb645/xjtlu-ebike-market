"use client";

import type { BatteryType, CampusZone, LicenseType } from "@prisma/client";
import {
  ArrowLeft,
  ChartColumn,
  Check,
  CircleX,
  ImagePlus,
  LoaderCircle,
  ShieldCheck,
  Sparkles,
  Star,
  Trash2,
  TriangleAlert,
} from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  useEffect,
  useId,
  useRef,
  useState,
  type ChangeEvent,
  type DragEvent,
  type FormEvent,
  type ReactNode,
} from "react";
import { PricePositionChart } from "@/components/market/PricePositionChart";
import { PRICE_TIER_LABELS, PriceCompetitivenessBadge } from "@/components/market/VehicleCard";
import {
  Badge,
  Button,
  buttonVariants,
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
  FieldError,
  focusRingClass,
  Input,
  Label,
  Select,
  Skeleton,
  Textarea,
} from "@/components/ui";
import { ApiClientError, apiFetch } from "@/lib/api/client";
import {
  ACCESSORY_OPTIONS,
  BATTERY_TYPE_LABELS,
  CAMPUS_KEYS,
  CAMPUS_LABELS,
  CAMPUS_OF_ZONE,
  CAMPUS_PICKUP_LANDMARKS,
  CAMPUS_ZONE_LABELS,
  CAMPUS_ZONES_BY_CAMPUS,
  EBIKE_BRAND_MODELS,
  LICENSE_TYPE_LABELS,
  getPickupLandmarkGroups,
  type CampusKey,
} from "@/lib/constants/xjtlu";
import { compressImageToJpeg } from "@/lib/images/client-compress";
import { cn, formatPrice } from "@/lib/utils";
import { vehicleCreateSchema } from "@/lib/validation/transaction";
import type {
  PricingSuggestionDto,
  SellerVehicleItemDto,
  UploadedImageDto,
} from "@/types/transaction";

const MAX_IMAGES = 6;
const PRICING_DEBOUNCE_MS = 300;

type FieldErrors = Record<string, string[]>;

interface FormState {
  title: string;
  brand: string;
  model: string;
  originalPrice: string;
  askingPrice: string;
  purchaseYear: string;
  ageMonths: string;
  batteryType: BatteryType;
  batteryHealth: string;
  rangeKm: string;
  licenseType: LicenseType;
  accessories: string[];
  campusZone: CampusZone;
  pickupLandmark: string;
  description: string;
}

export interface VehicleFormProps {
  mode: "create" | "edit";
  /** Required in edit mode: the seller's own vehicle as loaded by the server. */
  initial?: SellerVehicleItemDto | null;
  /** Seller's usual campus, used as the create-mode default. */
  defaultCampusZone?: CampusZone;
}

function initialState(initial: SellerVehicleItemDto | null | undefined, zone: CampusZone): FormState {
  if (initial) {
    return {
      title: initial.title,
      brand: initial.brand,
      model: initial.model,
      originalPrice: String(initial.originalPrice),
      askingPrice: String(initial.askingPrice),
      purchaseYear: String(initial.purchaseYear),
      ageMonths: String(initial.ageMonths),
      batteryType: initial.batteryType,
      batteryHealth: String(initial.batteryHealth),
      rangeKm: String(initial.rangeKm),
      licenseType: initial.licenseType,
      accessories: [...initial.accessories],
      campusZone: initial.campusZone,
      pickupLandmark: initial.pickupLandmark,
      description: initial.description,
    };
  }
  return {
    title: "",
    brand: "",
    model: "",
    originalPrice: "",
    askingPrice: "",
    purchaseYear: "",
    ageMonths: "",
    batteryType: "LITHIUM",
    batteryHealth: "",
    rangeKm: "",
    licenseType: "GREEN_PLATE",
    accessories: [],
    campusZone: zone,
    pickupLandmark: "",
    description: "",
  };
}

function parseIntInRange(value: string, min: number, max: number): number | null {
  if (value.trim() === "") return null;
  const n = Number(value);
  return Number.isInteger(n) && n >= min && n <= max ? n : null;
}

/* -------------------------------------------------------------------------- */
/*                                Field shell                                 */
/* -------------------------------------------------------------------------- */

function FieldShell({
  id,
  label,
  required,
  hint,
  error,
  className,
  children,
}: {
  id: string;
  label: string;
  required?: boolean;
  hint?: ReactNode;
  error?: string[];
  className?: string;
  children: ReactNode;
}) {
  return (
    <div className={cn("min-w-0 space-y-1.5", className)}>
      <Label htmlFor={id} required={required}>
        {label}
      </Label>
      {children}
      {hint && !error ? <p className="text-xs text-muted">{hint}</p> : null}
      <FieldError id={`${id}-error`} message={error} />
    </div>
  );
}

function Chip({
  selected,
  onClick,
  children,
}: {
  selected: boolean;
  onClick: () => void;
  children: ReactNode;
}) {
  return (
    <button
      type="button"
      aria-pressed={selected}
      onClick={onClick}
      className={cn(
        "inline-flex h-8 items-center gap-1 rounded-full border px-3 text-xs font-medium transition-[border-color,background-color,color,transform] duration-200 active:scale-[0.97]",
        focusRingClass,
        selected
          ? "border-iris/30 bg-gradient-to-br from-iris/[0.1] to-orchid/[0.08] text-brand shadow-[0_4px_12px_-8px_rgba(109,40,217,0.7)]"
          : "border-border bg-surface text-muted hover:border-iris/30 hover:text-ink",
      )}
    >
      {selected ? <Check aria-hidden="true" className="size-3.5 text-iris" /> : null}
      {children}
    </button>
  );
}

/* -------------------------------------------------------------------------- */
/*                                Vehicle form                                */
/* -------------------------------------------------------------------------- */

export function VehicleForm({ mode, initial, defaultCampusZone = "WENXING" }: VehicleFormProps) {
  const router = useRouter();
  const formId = useId();
  const fileInputRef = useRef<HTMLInputElement>(null);
  const uploadingRef = useRef(false);

  const [form, setForm] = useState<FormState>(() => initialState(initial, defaultCampusZone));
  const [landmarkGroupZone, setLandmarkGroupZone] = useState<CampusZone>(() => {
    const startZone = initial?.campusZone ?? defaultCampusZone;
    if (initial?.pickupLandmark) {
      const campus = CAMPUS_OF_ZONE[startZone];
      const matched = CAMPUS_ZONES_BY_CAMPUS[campus].find((z) =>
        CAMPUS_PICKUP_LANDMARKS[z].includes(initial.pickupLandmark),
      );
      if (matched) return matched;
    }
    return startZone;
  });
  const [images, setImages] = useState<string[]>(() => (initial ? [...initial.images] : []));
  const [fieldErrors, setFieldErrors] = useState<FieldErrors>({});
  const [bannerError, setBannerError] = useState<{ message: string; conflict: boolean } | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const [upload, setUpload] = useState<{ current: number; total: number; stage: "compress" | "upload"; name: string } | null>(null);
  const [uploadErrors, setUploadErrors] = useState<string[]>([]);
  const [dragOver, setDragOver] = useState(false);

  const fid = (name: string) => `${formId}-${name}`;
  const aria = (name: string) => ({
    id: fid(name),
    "aria-invalid": fieldErrors[name] ? (true as const) : undefined,
    "aria-describedby": fieldErrors[name] ? `${fid(name)}-error` : undefined,
  });

  function update<K extends keyof FormState>(key: K, value: FormState[K]) {
    setForm((prev) => ({ ...prev, [key]: value }));
    if (fieldErrors[key]) {
      setFieldErrors((prev) => {
        const next = { ...prev };
        delete next[key];
        return next;
      });
    }
  }

  /* ------------------------------ Pricing card ----------------------------- */

  const askingPriceNum = parseIntInRange(form.askingPrice, 1, 30000);
  const ageMonthsNum = parseIntInRange(form.ageMonths, 0, 120);
  const brandTrimmed = form.brand.trim();
  const pricingQuery =
    brandTrimmed && ageMonthsNum !== null
      ? (() => {
          const params = new URLSearchParams({
            brand: brandTrimmed,
            ageMonths: String(ageMonthsNum),
            licenseType: form.licenseType,
          });
          if (askingPriceNum !== null) params.set("askingPrice", String(askingPriceNum));
          if (mode === "edit" && initial) params.set("excludeVehicleId", initial.id);
          return params.toString();
        })()
      : null;

  const [pricing, setPricing] = useState<{
    key: string;
    data: PricingSuggestionDto | null;
    error: string | null;
  } | null>(null);

  useEffect(() => {
    if (!pricingQuery) return;
    const controller = new AbortController();
    const timer = window.setTimeout(async () => {
      try {
        const data = await apiFetch<PricingSuggestionDto>(
          `/api/v1/vehicles/pricing-suggestion?${pricingQuery}`,
          { signal: controller.signal },
        );
        setPricing({ key: pricingQuery, data, error: null });
      } catch (err) {
        if (controller.signal.aborted) return;
        setPricing((prev) => ({
          key: pricingQuery,
          data: prev?.data ?? null,
          error: err instanceof ApiClientError ? err.message : "定价建议加载失败",
        }));
      }
    }, PRICING_DEBOUNCE_MS);
    return () => {
      controller.abort();
      window.clearTimeout(timer);
    };
  }, [pricingQuery]);

  const pricingLoading = pricingQuery !== null && pricing?.key !== pricingQuery;
  const suggestion = pricingQuery ? (pricing?.data ?? null) : null;
  const pricingError = pricingQuery && pricing?.key === pricingQuery ? pricing.error : null;

  /* ------------------------------ Image upload ----------------------------- */

  async function handleFiles(fileList: FileList | File[]) {
    if (uploadingRef.current || upload) return;
    const files = Array.from(fileList).filter((f) => f.type.startsWith("image/"));
    if (files.length === 0) return;
    const slots = MAX_IMAGES - images.length;
    const errors: string[] = [];
    if (slots <= 0) {
      setUploadErrors([`最多上传 ${MAX_IMAGES} 张照片，请先删除部分照片`]);
      return;
    }
    if (files.length > slots) {
      errors.push(`最多上传 ${MAX_IMAGES} 张照片，已忽略多余的 ${files.length - slots} 张`);
    }
    const queue = files.slice(0, slots);
    uploadingRef.current = true;
    try {
      for (let i = 0; i < queue.length; i++) {
        const file = queue[i];
        try {
          setUpload({ current: i + 1, total: queue.length, stage: "compress", name: file.name });
          const compressed = await compressImageToJpeg(file);
          setUpload({ current: i + 1, total: queue.length, stage: "upload", name: file.name });
          const formData = new FormData();
          formData.append("file", compressed);
          const uploaded = await apiFetch<UploadedImageDto>("/api/v1/uploads", {
            method: "POST",
            body: formData,
          });
          setImages((prev) => (prev.length >= MAX_IMAGES ? prev : [...prev, uploaded.url]));
          setFieldErrors((prev) => {
            if (!prev.images) return prev;
            const next = { ...prev };
            delete next.images;
            return next;
          });
        } catch (err) {
          const reason =
            err instanceof ApiClientError || err instanceof Error ? err.message : "上传失败";
          errors.push(`${file.name}：${reason}`);
        }
      }
      setUploadErrors(errors);
    } finally {
      uploadingRef.current = false;
      setUpload(null);
    }
  }

  function onFileInput(event: ChangeEvent<HTMLInputElement>) {
    const files = event.target.files;
    if (files) void handleFiles(files);
    event.target.value = "";
  }

  function onDrop(event: DragEvent<HTMLDivElement>) {
    event.preventDefault();
    setDragOver(false);
    if (upload) return;
    void handleFiles(event.dataTransfer.files);
  }

  function setCover(index: number) {
    setImages((prev) => [prev[index], ...prev.filter((_, i) => i !== index)]);
  }

  function removeImage(index: number) {
    setImages((prev) => prev.filter((_, i) => i !== index));
  }

  /* -------------------------------- Submit -------------------------------- */

  function focusFirstError() {
    window.requestAnimationFrame(() => {
      const el = document.querySelector<HTMLElement>(`[id^="${formId}"][aria-invalid="true"]`);
      el?.focus();
      el?.scrollIntoView({ block: "center", behavior: "smooth" });
    });
  }

  async function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (submitting || upload || uploadingRef.current) return;
    setBannerError(null);

    const payload = {
      title: form.title,
      brand: form.brand,
      model: form.model,
      originalPrice: form.originalPrice,
      askingPrice: form.askingPrice,
      purchaseYear: form.purchaseYear,
      ageMonths: form.ageMonths,
      batteryType: form.batteryType,
      batteryHealth: form.batteryHealth,
      rangeKm: form.rangeKm,
      licenseType: form.licenseType,
      accessories: form.accessories,
      campusZone: form.campusZone,
      pickupLandmark: form.pickupLandmark,
      description: form.description,
      images,
    };

    const parsed = vehicleCreateSchema.safeParse(payload);
    if (!parsed.success) {
      const flat = parsed.error.flatten().fieldErrors as FieldErrors;
      // Empty numeric inputs coerce to 0; show a friendlier "required" message.
      for (const key of ["originalPrice", "askingPrice", "purchaseYear", "ageMonths", "batteryHealth", "rangeKm"] as const) {
        if (form[key].trim() === "") flat[key] = ["此项为必填"];
      }
      setFieldErrors(flat);
      setBannerError({ message: "请检查标红的字段后再提交", conflict: false });
      focusFirstError();
      return;
    }

    setSubmitting(true);
    setFieldErrors({});
    try {
      const saved =
        mode === "edit" && initial
          ? await apiFetch<SellerVehicleItemDto>(`/api/v1/vehicles/${initial.id}`, {
              method: "PATCH",
              body: parsed.data,
            })
          : await apiFetch<SellerVehicleItemDto>("/api/v1/vehicles", {
              method: "POST",
              body: parsed.data,
            });
      router.push(saved?.id ? `/vehicles/${saved.id}` : "/seller");
      router.refresh();
    } catch (err) {
      if (err instanceof ApiClientError) {
        if (err.fieldErrors && Object.keys(err.fieldErrors).length > 0) {
          setFieldErrors(err.fieldErrors);
          focusFirstError();
        }
        setBannerError({ message: err.message, conflict: err.status === 409 });
      } else {
        setBannerError({ message: "提交失败，请检查网络后重试", conflict: false });
      }
      setSubmitting(false);
    }
  }

  /* --------------------------------- Render -------------------------------- */

  const brandModels = EBIKE_BRAND_MODELS.find((b) => b.brand === brandTrimmed)?.models ?? [];
  const selectedCampus = CAMPUS_OF_ZONE[form.campusZone];
  const zoneOptions = CAMPUS_ZONES_BY_CAMPUS[selectedCampus];
  const landmarkGroups = getPickupLandmarkGroups(selectedCampus);
  const landmarkPresets = CAMPUS_PICKUP_LANDMARKS[landmarkGroupZone] ?? [];

  function selectCampus(campus: CampusKey) {
    const nextZone: CampusZone =
      campus === "TAICANG"
        ? "TAICANG"
        : CAMPUS_OF_ZONE[form.campusZone] === "SUZHOU"
          ? form.campusZone
          : "WENXING";
    update("campusZone", nextZone);
    setLandmarkGroupZone(nextZone);
  }
  const busy = submitting || upload !== null;
  const retention =
    askingPriceNum !== null && Number(form.originalPrice) > 0
      ? (askingPriceNum / Number(form.originalPrice)) * 100
      : null;

  return (
    <form onSubmit={onSubmit} noValidate className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_380px] lg:gap-8">
      <div className="min-w-0 space-y-6">
        {/* Photos */}
        <Card>
          <CardHeader>
            <div className="flex flex-wrap items-center justify-between gap-2">
              <CardTitle>车辆实拍照片</CardTitle>
              <Badge variant="accent">
                <ShieldCheck aria-hidden="true" />
                已客户端压缩并剥离 EXIF/GPS 隐私
              </Badge>
            </div>
            <CardDescription>
              1 ~ 6 张，第 1 张为封面。照片在浏览器内压缩为 JPEG（长边 ≤ 1200px），不会上传定位信息。
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-3">
            <div
              onDragOver={(e) => {
                e.preventDefault();
                if (!dragOver) setDragOver(true);
              }}
              onDragLeave={() => setDragOver(false)}
              onDrop={onDrop}
              className={cn(
                "relative flex flex-col items-center justify-center gap-2 overflow-hidden rounded-2xl border-2 border-dashed px-4 py-9 text-center transition-[border-color,background-color,box-shadow] duration-300",
                dragOver
                  ? "border-orchid/60 bg-gradient-to-br from-iris/[0.07] to-orchid/[0.08] shadow-[0_0_0_6px_rgba(206,87,193,0.08)]"
                  : "border-iris/20 bg-[radial-gradient(circle_at_50%_0%,rgba(206,87,193,0.08),transparent_60%)] bg-canvas",
                fieldErrors.images && "border-danger/40",
              )}
            >
              {upload ? (
                <>
                  <LoaderCircle aria-hidden="true" className="size-6 animate-spin text-iris" />
                  <p className="text-sm font-medium text-ink" role="status" aria-live="polite">
                    {upload.stage === "compress" ? "正在压缩" : "正在上传"}第{" "}
                    <span className="tabular-nums">
                      {upload.current}/{upload.total}
                    </span>{" "}
                    张
                  </p>
                  <div className="h-1.5 w-48 overflow-hidden rounded-full bg-border" aria-hidden="true">
                    <div
                      className="h-full rounded-full bg-gradient-to-r from-brand via-iris to-orchid transition-[width] duration-300"
                      style={{
                        width: `${(((upload.current - 1) + (upload.stage === "upload" ? 0.5 : 0)) / upload.total) * 100}%`,
                      }}
                    />
                  </div>
                  <p className="max-w-full truncate text-xs text-muted">{upload.name}</p>
                </>
              ) : (
                <>
                  <span
                    aria-hidden="true"
                    className="inline-flex size-12 items-center justify-center rounded-2xl bg-white text-iris shadow-[0_1px_2px_rgba(1,5,68,0.06),0_10px_24px_-12px_rgba(109,40,217,0.55)] ring-1 ring-border"
                  >
                    <ImagePlus className="size-5" />
                  </span>
                  <p className="text-sm text-ink">拖拽照片到此处，或</p>
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => fileInputRef.current?.click()}
                    disabled={images.length >= MAX_IMAGES}
                  >
                    选择照片
                  </Button>
                  <p className="text-xs text-muted tabular-nums">
                    支持 JPG / PNG / WebP · 已上传 {images.length}/{MAX_IMAGES}
                  </p>
                </>
              )}
              <input
                ref={fileInputRef}
                id={fid("images")}
                type="file"
                accept="image/jpeg,image/png,image/webp"
                multiple
                disabled={Boolean(upload) || images.length >= MAX_IMAGES}
                className="sr-only"
                tabIndex={-1}
                aria-invalid={fieldErrors.images ? true : undefined}
                aria-describedby={fieldErrors.images ? `${fid("images")}-error` : undefined}
                onChange={onFileInput}
              />
            </div>
            <FieldError id={`${fid("images")}-error`} message={fieldErrors.images} />
            {uploadErrors.length > 0 ? (
              <ul role="alert" className="space-y-1 rounded-lg border border-danger/20 bg-danger/8 px-3 py-2 text-xs text-danger">
                {uploadErrors.map((msg) => (
                  <li key={msg}>{msg}</li>
                ))}
              </ul>
            ) : null}

            {images.length > 0 ? (
              <ul className="grid grid-cols-2 gap-3 sm:grid-cols-3">
                {images.map((url, index) => (
                  <li
                    key={url}
                    className="overflow-hidden rounded-xl border border-border/80 bg-surface shadow-[0_1px_2px_rgba(1,5,68,0.04)]"
                  >
                    <div className="relative aspect-[4/3] bg-canvas">
                      <img src={url} alt={`车辆照片 ${index + 1}`} className="size-full object-cover" />
                      {index === 0 ? (
                        <span className="absolute top-2 left-2 inline-flex items-center gap-1 rounded-full bg-gradient-to-r from-brand to-iris px-2 py-0.5 text-[11px] font-medium text-white shadow-[0_4px_10px_-4px_rgba(1,5,68,0.6)]">
                          <Star aria-hidden="true" className="size-3" />
                          主图
                        </span>
                      ) : null}
                    </div>
                    <div className="flex items-center justify-between gap-1 px-1.5 py-1">
                      <Button
                        variant="ghost"
                        size="sm"
                        className="h-7 px-2"
                        onClick={() => setCover(index)}
                        disabled={index === 0}
                      >
                        设为封面
                      </Button>
                      <Button
                        variant="ghost"
                        size="sm"
                        className="h-7 px-2 text-danger hover:bg-danger/8 hover:text-danger"
                        onClick={() => removeImage(index)}
                        aria-label={`删除第 ${index + 1} 张照片`}
                      >
                        <Trash2 aria-hidden="true" />
                        删除
                      </Button>
                    </div>
                  </li>
                ))}
              </ul>
            ) : null}
          </CardContent>
        </Card>

        {/* Basics */}
        <Card>
          <CardHeader>
            <CardTitle>品牌与标题</CardTitle>
            <CardDescription>品牌与车龄决定同类参考价，请尽量准确填写。</CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <FieldShell id={fid("brand")} label="品牌" required error={fieldErrors.brand}>
              <div className="flex flex-wrap gap-1.5" role="group" aria-label="常见品牌">
                {EBIKE_BRAND_MODELS.map(({ brand }) => (
                  <Chip
                    key={brand}
                    selected={brandTrimmed === brand}
                    onClick={() => {
                      if (brandTrimmed !== brand) update("model", "");
                      update("brand", brand);
                    }}
                  >
                    {brand}
                  </Chip>
                ))}
              </div>
              <Input
                {...aria("brand")}
                value={form.brand}
                maxLength={30}
                placeholder="或输入其他品牌，例如：新日"
                onChange={(e) => update("brand", e.target.value)}
              />
            </FieldShell>

            <FieldShell id={fid("model")} label="车型" required error={fieldErrors.model}>
              {brandModels.length > 0 ? (
                <div className="flex flex-wrap gap-1.5" role="group" aria-label={`${brandTrimmed} 常见车型`}>
                  {brandModels.map((model) => (
                    <Chip key={model} selected={form.model.trim() === model} onClick={() => update("model", model)}>
                      {model}
                    </Chip>
                  ))}
                </div>
              ) : null}
              <Input
                {...aria("model")}
                value={form.model}
                maxLength={40}
                list={`${fid("model")}-list`}
                placeholder="例如：F90M"
                onChange={(e) => update("model", e.target.value)}
              />
              <datalist id={`${fid("model")}-list`}>
                {brandModels.map((m) => (
                  <option key={m} value={m} />
                ))}
              </datalist>
            </FieldShell>

            <FieldShell
              id={fid("title")}
              label="标题"
              required
              error={fieldErrors.title}
              hint={`${form.title.trim().length}/80 · 建议包含品牌型号、车况亮点与交割校区`}
            >
              <div className="flex gap-2">
                <Input
                  {...aria("title")}
                  value={form.title}
                  maxLength={80}
                  placeholder="例如：九号 F90M 锂电 · 电池 92% · 北校区自提"
                  onChange={(e) => update("title", e.target.value)}
                />
                {brandTrimmed && form.model.trim() ? (
                  <Button
                    variant="outline"
                    className="shrink-0"
                    onClick={() =>
                      update(
                        "title",
                        `${brandTrimmed} ${form.model.trim()} · ${BATTERY_TYPE_LABELS[form.batteryType]}${
                          form.batteryHealth ? ` ${form.batteryHealth}%` : ""
                        } · ${CAMPUS_ZONE_LABELS[form.campusZone]}自提`.slice(0, 80),
                      )
                    }
                  >
                    <Sparkles aria-hidden="true" />
                    生成
                  </Button>
                ) : null}
              </div>
            </FieldShell>
          </CardContent>
        </Card>

        {/* Price & condition */}
        <Card>
          <CardHeader>
            <CardTitle>价格与车况</CardTitle>
            <CardDescription>所有金额为整数人民币；右侧会实时对比同类车的参考价。</CardDescription>
          </CardHeader>
          <CardContent className="grid gap-4 sm:grid-cols-2">
            <FieldShell id={fid("originalPrice")} label="购入原价（元）" required error={fieldErrors.originalPrice}>
              <Input
                {...aria("originalPrice")}
                type="number"
                inputMode="numeric"
                min={500}
                max={30000}
                step={1}
                className="tabular-nums"
                value={form.originalPrice}
                onChange={(e) => update("originalPrice", e.target.value)}
              />
            </FieldShell>
            <FieldShell
              id={fid("askingPrice")}
              label="挂牌价（元）"
              required
              error={fieldErrors.askingPrice}
              hint={retention !== null ? `保值率 ${retention.toFixed(1)}%` : undefined}
            >
              <Input
                {...aria("askingPrice")}
                type="number"
                inputMode="numeric"
                min={100}
                max={30000}
                step={1}
                className="tabular-nums"
                value={form.askingPrice}
                onChange={(e) => update("askingPrice", e.target.value)}
              />
            </FieldShell>
            <FieldShell id={fid("purchaseYear")} label="购入年份" required error={fieldErrors.purchaseYear}>
              <Input
                {...aria("purchaseYear")}
                type="number"
                inputMode="numeric"
                min={2018}
                max={2027}
                step={1}
                placeholder="例如：2024"
                className="tabular-nums"
                value={form.purchaseYear}
                onChange={(e) => update("purchaseYear", e.target.value)}
              />
            </FieldShell>
            <FieldShell id={fid("ageMonths")} label="车龄（月）" required error={fieldErrors.ageMonths} hint="实际骑行月数，0 ~ 120">
              <Input
                {...aria("ageMonths")}
                type="number"
                inputMode="numeric"
                min={0}
                max={120}
                step={1}
                className="tabular-nums"
                value={form.ageMonths}
                onChange={(e) => update("ageMonths", e.target.value)}
              />
            </FieldShell>
            <FieldShell id={fid("batteryType")} label="电池类型" required error={fieldErrors.batteryType}>
              <Select
                {...aria("batteryType")}
                value={form.batteryType}
                onChange={(e) => update("batteryType", e.target.value as BatteryType)}
              >
                {(Object.entries(BATTERY_TYPE_LABELS) as Array<[BatteryType, string]>).map(([value, label]) => (
                  <option key={value} value={value}>
                    {label}
                  </option>
                ))}
              </Select>
            </FieldShell>
            <FieldShell id={fid("batteryHealth")} label="电池健康度（%）" required error={fieldErrors.batteryHealth} hint="30 ~ 100，可参考 App 或充电满电续航估算">
              <Input
                {...aria("batteryHealth")}
                type="number"
                inputMode="numeric"
                min={30}
                max={100}
                step={1}
                className="tabular-nums"
                value={form.batteryHealth}
                onChange={(e) => update("batteryHealth", e.target.value)}
              />
            </FieldShell>
            <FieldShell id={fid("rangeKm")} label="实测续航（km）" required error={fieldErrors.rangeKm}>
              <Input
                {...aria("rangeKm")}
                type="number"
                inputMode="numeric"
                min={10}
                max={250}
                step={1}
                className="tabular-nums"
                value={form.rangeKm}
                onChange={(e) => update("rangeKm", e.target.value)}
              />
            </FieldShell>
            <FieldShell id={fid("licenseType")} label="苏州牌照类型" required error={fieldErrors.licenseType}>
              <Select
                {...aria("licenseType")}
                value={form.licenseType}
                onChange={(e) => update("licenseType", e.target.value as LicenseType)}
              >
                {(Object.entries(LICENSE_TYPE_LABELS) as Array<[LicenseType, string]>).map(([value, label]) => (
                  <option key={value} value={value}>
                    {label}
                  </option>
                ))}
              </Select>
            </FieldShell>

            <div className="space-y-1.5 sm:col-span-2">
              <p className="text-sm font-medium text-ink" id={fid("accessories")}>
                随车配件
              </p>
              <div className="flex flex-wrap gap-1.5" role="group" aria-labelledby={fid("accessories")}>
                {ACCESSORY_OPTIONS.map((item) => {
                  const selected = form.accessories.includes(item);
                  return (
                    <Chip
                      key={item}
                      selected={selected}
                      onClick={() =>
                        update(
                          "accessories",
                          selected ? form.accessories.filter((a) => a !== item) : [...form.accessories, item],
                        )
                      }
                    >
                      {item}
                    </Chip>
                  );
                })}
              </div>
              <FieldError message={fieldErrors.accessories} />
            </div>
          </CardContent>
        </Card>

        {/* Handover */}
        <Card>
          <CardHeader>
            <CardTitle>所在区域与自由约定交割地点</CardTitle>
            <CardDescription>
              车辆归属苏州校区或太仓校区；具体验车交易地点可在四大公寓或学校教学区之间自由选择。
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="space-y-2">
              <Label>所属主校区</Label>
              <div className="inline-flex rounded-xl border border-border bg-canvas p-1" role="group" aria-label="选择所属主校区">
                {CAMPUS_KEYS.map((key) => {
                  const active = selectedCampus === key;
                  return (
                    <button
                      key={key}
                      type="button"
                      onClick={() => selectCampus(key)}
                      aria-pressed={active}
                      className={cn(
                        "rounded-lg px-3.5 py-1.5 text-sm font-medium transition-colors",
                        focusRingClass,
                        active
                          ? "bg-brand text-white shadow-[0_1px_2px_rgba(1,5,68,0.12)]"
                          : "text-muted hover:text-ink",
                      )}
                    >
                      {CAMPUS_LABELS[key]}
                    </button>
                  );
                })}
              </div>
            </div>

            <FieldShell id={fid("campusZone")} label="常用交割区域" required error={fieldErrors.campusZone}>
              <Select
                {...aria("campusZone")}
                value={form.campusZone}
                onChange={(e) => {
                  const nextZone = e.target.value as CampusZone;
                  update("campusZone", nextZone);
                  setLandmarkGroupZone(nextZone);
                }}
              >
                {zoneOptions.map((value) => (
                  <option key={value} value={value}>
                    {value === "TAICANG" ? "太仓校区（含太仓宿舍）" : CAMPUS_ZONE_LABELS[value]}
                  </option>
                ))}
              </Select>
            </FieldShell>

            <FieldShell
              id={fid("pickupLandmark")}
              label="交割地标"
              required
              error={fieldErrors.pickupLandmark}
              hint="建议选择白天人流较多的公寓门口车棚或教学楼广场；买家预约时也可再协商具体位置。"
            >
              {selectedCampus === "SUZHOU" ? (
                <div className="space-y-1.5">
                  <p className="text-xs text-muted">按苏州校区教学区 / 四大公寓自由挑选常用地标：</p>
                  <div className="flex flex-wrap gap-1.5" role="group" aria-label="切换苏州校区交割片区">
                    {landmarkGroups.map((group) => (
                      <button
                        key={group.zone}
                        type="button"
                        onClick={() => setLandmarkGroupZone(group.zone)}
                        aria-pressed={landmarkGroupZone === group.zone}
                        className={cn(
                          "rounded-full border px-2.5 py-1 text-xs font-medium transition-colors",
                          focusRingClass,
                          landmarkGroupZone === group.zone
                            ? "border-iris/40 bg-iris/[0.1] text-iris"
                            : "border-border bg-white text-muted hover:text-ink",
                        )}
                      >
                        {group.label}
                      </button>
                    ))}
                  </div>
                </div>
              ) : null}

              <div className="flex flex-wrap gap-1.5" role="group" aria-label="校内常用地标">
                {landmarkPresets.map((preset) => (
                  <Chip
                    key={preset}
                    selected={form.pickupLandmark.trim() === preset}
                    onClick={() => update("pickupLandmark", preset)}
                  >
                    {preset}
                  </Chip>
                ))}
              </div>
              <Input
                {...aria("pickupLandmark")}
                value={form.pickupLandmark}
                maxLength={60}
                placeholder="或输入具体交易地点（如公寓门口、教学楼车棚）"
                onChange={(e) => update("pickupLandmark", e.target.value)}
              />
            </FieldShell>

            <FieldShell
              id={fid("description")}
              label="详细车况说明"
              required
              error={fieldErrors.description}
              hint={`${form.description.trim().length}/1200 · 说明磕碰、维修、电池更换记录与出售原因`}
            >
              <Textarea
                {...aria("description")}
                rows={6}
                maxLength={1200}
                value={form.description}
                placeholder="例如：2024 年 3 月购入，日常通勤苏州校区中心楼与文星公寓，无事故；左侧后视镜有轻微划痕；原装充电器与两把钥匙齐全。"
                onChange={(e) => update("description", e.target.value)}
              />
            </FieldShell>
          </CardContent>
        </Card>

        {/* Submit bar */}
        <Card>
          <CardContent className="space-y-3 pt-5">
            {bannerError ? (
              <div
                role="alert"
                className="flex items-start gap-2 rounded-xl border border-danger/20 bg-danger/8 px-3 py-2 text-sm text-danger"
              >
                <CircleX aria-hidden="true" className="mt-0.5 size-4 shrink-0" />
                <div>
                  {bannerError.conflict ? <p className="font-semibold">操作冲突（409）</p> : null}
                  <p>{bannerError.message}</p>
                </div>
              </div>
            ) : null}
            {suggestion?.anomalyWarning.isAnomaly ? (
              <p className="text-xs text-warning">
                当前挂牌价偏离同类参考区间，提交后将进入「定价待核查」，管理员核查通过前不在市场展示。
              </p>
            ) : null}
            <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
              <Link href="/seller" className={buttonVariants({ variant: "ghost" })}>
                <ArrowLeft aria-hidden="true" />
                返回工作台
              </Link>
              <Button
                type="submit"
                size="lg"
                loading={submitting}
                loadingText={mode === "edit" ? "保存中…" : "发布中…"}
                disabled={busy}
              >
                {mode === "edit" ? "保存修改" : "发布车辆"}
              </Button>
            </div>
            {upload ? <p className="text-right text-xs text-muted">照片上传完成后即可提交</p> : null}
          </CardContent>
        </Card>
      </div>

      {/* Sticky pricing card */}
      <aside className="lg:sticky lg:top-24 lg:self-start">
        <PricingSuggestionCard
          ready={pricingQuery !== null}
          loading={pricingLoading}
          error={pricingError}
          suggestion={suggestion}
          askingPrice={askingPriceNum}
          onApplyMedian={(price) => update("askingPrice", String(price))}
        />
      </aside>
    </form>
  );
}

/* -------------------------------------------------------------------------- */
/*                          Pricing suggestion card                           */
/* -------------------------------------------------------------------------- */

function PricingSuggestionCard({
  ready,
  loading,
  error,
  suggestion,
  askingPrice,
  onApplyMedian,
}: {
  ready: boolean;
  loading: boolean;
  error: string | null;
  suggestion: PricingSuggestionDto | null;
  askingPrice: number | null;
  onApplyMedian: (price: number) => void;
}) {
  const reference = suggestion?.reference ?? null;

  return (
    <Card aria-busy={loading || undefined} className="relative overflow-hidden">
      <div aria-hidden="true" className="xj-hairline h-0.5 w-full" />
      <CardHeader className="pt-5">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <span
              aria-hidden="true"
              className="inline-flex size-7 items-center justify-center rounded-lg bg-gradient-to-br from-brand to-iris text-white shadow-[0_6px_14px_-8px_rgba(1,5,68,0.8)]"
            >
              <ChartColumn className="size-3.5" />
            </span>
            <CardTitle>实时定价建议</CardTitle>
          </div>
          {loading ? (
            <LoaderCircle aria-label="正在更新" className="size-4 animate-spin text-iris" />
          ) : null}
        </div>
        <CardDescription>基于近期同类车辆挂牌与成交数据，仅供参考。</CardDescription>
      </CardHeader>
      <CardContent className="space-y-4">
        {!ready ? (
          <p className="rounded-xl border border-dashed border-iris/20 bg-iris/[0.03] px-3 py-6 text-center text-sm text-muted">
            填写<span className="font-medium text-ink">品牌</span>与<span className="font-medium text-ink">车龄</span>
            后，这里会给出同类车的建议价格区间。
          </p>
        ) : !suggestion ? (
          error ? (
            <p role="alert" className="rounded-xl border border-danger/20 bg-danger/8 px-3 py-2 text-sm text-danger">
              {error}
            </p>
          ) : (
            <div className="space-y-2" aria-hidden="true">
              <Skeleton className="h-5 w-32" />
              <Skeleton className="h-9 w-48" />
              <Skeleton className="h-24 rounded-xl" />
            </div>
          )
        ) : (
          <div className={cn("space-y-4 transition-opacity", loading && "opacity-60")}>
            <div className="flex flex-wrap items-center gap-1.5">
              <Badge variant={reference?.tier === "INSUFFICIENT" ? "outline" : "brand"}>
                {reference ? PRICE_TIER_LABELS[reference.tier] : "—"}
              </Badge>
              <Badge variant="neutral" className="tabular-nums">
                n={reference?.sampleSize ?? 0}
              </Badge>
              {reference && askingPrice !== null ? (
                <PriceCompetitivenessBadge askingPrice={askingPrice} reference={reference} />
              ) : null}
            </div>

            {suggestion.suggestedMinPrice !== null && suggestion.suggestedMaxPrice !== null ? (
              <div className="space-y-1 rounded-xl border border-iris/10 bg-gradient-to-br from-iris/[0.05] via-white to-orchid/[0.06] px-3.5 py-3">
                <p className="text-xs text-muted">建议主流挂牌区间</p>
                <p className="text-2xl font-semibold tracking-[-0.02em] text-brand tabular-nums">
                  {formatPrice(suggestion.suggestedMinPrice)}
                  <span className="mx-1 text-muted">~</span>
                  {formatPrice(suggestion.suggestedMaxPrice)}
                </p>
              </div>
            ) : (
              <p className="text-sm text-muted">同类样本不足，暂无法给出建议区间，可参考原价与车况自行定价。</p>
            )}

            <dl className="grid grid-cols-2 gap-px overflow-hidden rounded-xl border border-border/80 bg-border/80 text-sm">
              <div className="bg-surface px-3 py-2">
                <dt className="text-xs text-muted">同类中位价</dt>
                <dd className="font-semibold text-ink tabular-nums">
                  {reference?.medianPrice != null ? formatPrice(reference.medianPrice) : "—"}
                </dd>
              </div>
              <div className="bg-surface px-3 py-2">
                <dt className="text-xs text-muted">中位成交周期</dt>
                <dd className="font-semibold text-ink tabular-nums">
                  {suggestion.medianSoldDays !== null ? `${suggestion.medianSoldDays} 天` : "—"}
                  <span className="ml-1 text-xs font-normal text-muted">n={suggestion.soldSampleSize}</span>
                </dd>
              </div>
            </dl>
            {suggestion.medianSoldDays !== null ? (
              <p className="text-xs text-muted">
                同类历史中位成交周期约 <span className="tabular-nums">{suggestion.medianSoldDays}</span> 天
              </p>
            ) : null}

            {reference?.medianPrice != null && askingPrice !== null ? (
              <PricePositionChart reference={reference} askingPrice={askingPrice} />
            ) : reference?.medianPrice != null ? (
              <p className="text-xs text-muted">填写挂牌价后可查看本车在同类价格中的位置。</p>
            ) : null}

            {reference?.medianPrice != null && askingPrice !== reference.medianPrice ? (
              <Button variant="outline" size="sm" className="w-full" onClick={() => onApplyMedian(reference.medianPrice as number)}>
                采用中位价 {formatPrice(reference.medianPrice)}
              </Button>
            ) : null}

            {suggestion.anomalyWarning.isAnomaly ? (
              <div className="flex gap-2.5 rounded-xl border border-warning/25 bg-warning/8 px-3 py-2.5">
                <TriangleAlert aria-hidden="true" className="mt-0.5 size-4 shrink-0 text-warning" />
                <div className="space-y-1">
                  <p className="text-sm font-medium text-warning">
                    挂牌价{suggestion.anomalyWarning.direction === "LOW" ? "明显偏低" : suggestion.anomalyWarning.direction === "HIGH" ? "明显偏高" : "偏离参考区间"}
                  </p>
                  {suggestion.anomalyWarning.reason ? (
                    <p className="text-xs leading-relaxed text-ink">{suggestion.anomalyWarning.reason}</p>
                  ) : null}
                  <p className="text-xs leading-relaxed text-muted">
                    不会阻止提交，但车辆将进入「定价待核查」（PENDING_REVIEW），管理员核查通过前不在市场大厅展示。
                  </p>
                </div>
              </div>
            ) : null}

            {error ? <p className="text-xs text-danger">{error}（显示的是上一次结果）</p> : null}
          </div>
        )}
      </CardContent>
    </Card>
  );
}
