export type FieldErrors = Record<string, string[]>;

export interface ApiErrorBody {
  error: {
    code: string;
    message: string;
    fieldErrors?: FieldErrors;
  };
}

/** Structured domain/HTTP error automatically serialized by withApi. */
export class ApiError extends Error {
  readonly status: number;
  readonly code: string;
  readonly fieldErrors?: FieldErrors;

  constructor(
    status: number,
    code: string,
    message: string,
    fieldErrors?: FieldErrors,
  ) {
    super(message);
    this.name = "ApiError";
    this.status = status;
    this.code = code;
    this.fieldErrors = fieldErrors;
  }
}

export function unauthorized(message = "请先登录后再操作"): ApiError {
  return new ApiError(401, "UNAUTHORIZED", message);
}

export function forbidden(message = "当前身份或权限不允许此操作"): ApiError {
  return new ApiError(403, "FORBIDDEN", message);
}

export function notFound(message = "请求的资源不存在"): ApiError {
  return new ApiError(404, "NOT_FOUND", message);
}

export function conflict(message = "操作冲突，请刷新后重试"): ApiError {
  return new ApiError(409, "CONFLICT", message);
}

export function payloadTooLarge(message = "上传内容超过允许的大小上限"): ApiError {
  return new ApiError(413, "PAYLOAD_TOO_LARGE", message);
}

export function unsupportedMediaType(
  message = "不支持的请求格式或媒体类型",
): ApiError {
  return new ApiError(415, "UNSUPPORTED_MEDIA_TYPE", message);
}

export function unprocessable(
  message = "请求参数校验失败",
  fieldErrors?: FieldErrors,
): ApiError {
  return new ApiError(422, "VALIDATION_ERROR", message, fieldErrors);
}

export function tooManyRequests(message = "请求过于频繁，请稍后再试"): ApiError {
  return new ApiError(429, "TOO_MANY_REQUESTS", message);
}
