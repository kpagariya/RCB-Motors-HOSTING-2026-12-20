export class ApiError extends Error {
  readonly status: number;
  readonly code: string;
  readonly details?: unknown;

  constructor(status: number, code: string, message: string, details?: unknown) {
    super(message);
    this.name = "ApiError";
    this.status = status;
    this.code = code;
    this.details = details;
  }
}

interface ErrorEnvelope {
  error?: { code?: string; message?: string; details?: unknown };
}

interface Parser<T> {
  parse: (value: unknown) => T;
}

type HttpMethod = "GET" | "POST" | "PUT" | "PATCH" | "DELETE";

interface RequestOptions<T> {
  method?: HttpMethod;
  body?: unknown;
  signal?: AbortSignal;
  schema: Parser<T>;
}

const API_BASE = "/api";

/** Components listen for this event to drop stale sessions immediately. */
export const UNAUTHORIZED_EVENT = "rcb:unauthorized";

async function apiRequest<T>(path: string, options: RequestOptions<T>): Promise<T> {
  const { method = "GET", body, signal, schema } = options;
  const headers: Record<string, string> = { Accept: "application/json" };

  if (body !== undefined) {
    headers["Content-Type"] = "application/json";
  }

  const response = await fetch(`${API_BASE}${path}`, {
    method,
    credentials: "include",
    headers,
    body: body === undefined ? undefined : JSON.stringify(body),
    signal
  });

  const payload = (await response.json().catch(() => null)) as
    | { data?: unknown }
    | ErrorEnvelope
    | null;

  if (!response.ok) {
    if (response.status === 401) {
      window.dispatchEvent(new Event(UNAUTHORIZED_EVENT));
    }
    const errorBody = payload as ErrorEnvelope | null;
    throw new ApiError(
      response.status,
      errorBody?.error?.code ?? "REQUEST_FAILED",
      errorBody?.error?.message ?? "The request could not be completed.",
      errorBody?.error?.details
    );
  }

  return schema.parse((payload as { data?: unknown } | null)?.data);
}

export function apiGet<T>(
  path: string,
  schema: Parser<T>,
  signal?: AbortSignal
): Promise<T> {
  return apiRequest(path, { method: "GET", schema, signal });
}

export function apiPost<T>(path: string, body: unknown, schema: Parser<T>): Promise<T> {
  return apiRequest(path, { method: "POST", body, schema });
}

export function apiPatch<T>(path: string, body: unknown, schema: Parser<T>): Promise<T> {
  return apiRequest(path, { method: "PATCH", body, schema });
}

export function apiDelete<T>(path: string, schema: Parser<T>): Promise<T> {
  return apiRequest(path, { method: "DELETE", schema });
}

/**
 * Multipart upload with real progress. `fetch` cannot report upload progress,
 * so this uses XMLHttpRequest and keeps the same success/error envelope.
 */
export function apiUpload<T>(
  path: string,
  formData: FormData,
  schema: Parser<T>,
  options: { onProgress?: (percent: number) => void; signal?: AbortSignal } = {}
): Promise<T> {
  return new Promise<T>((resolve, reject) => {
    const xhr = new XMLHttpRequest();
    xhr.open("POST", `${API_BASE}${path}`);
    xhr.withCredentials = true;
    xhr.setRequestHeader("Accept", "application/json");

    xhr.upload.addEventListener("progress", (event) => {
      if (event.lengthComputable && options.onProgress) {
        options.onProgress(Math.round((event.loaded / event.total) * 100));
      }
    });

    const abort = () => xhr.abort();
    options.signal?.addEventListener("abort", abort, { once: true });

    xhr.addEventListener("load", () => {
      options.signal?.removeEventListener("abort", abort);
      let payload: { data?: unknown } | ErrorEnvelope | null = null;
      try {
        payload = JSON.parse(xhr.responseText) as { data?: unknown } | ErrorEnvelope;
      } catch {
        payload = null;
      }

      if (xhr.status < 200 || xhr.status >= 300) {
        if (xhr.status === 401) {
          window.dispatchEvent(new Event(UNAUTHORIZED_EVENT));
        }
        const errorBody = payload as ErrorEnvelope | null;
        reject(
          new ApiError(
            xhr.status,
            errorBody?.error?.code ?? "REQUEST_FAILED",
            errorBody?.error?.message ?? "The upload could not be completed.",
            errorBody?.error?.details
          )
        );
        return;
      }

      try {
        resolve(schema.parse((payload as { data?: unknown } | null)?.data));
      } catch (error) {
        reject(error);
      }
    });

    xhr.addEventListener("error", () => {
      options.signal?.removeEventListener("abort", abort);
      reject(new ApiError(0, "NETWORK_ERROR", "The upload failed. Check your connection."));
    });

    xhr.addEventListener("abort", () => {
      options.signal?.removeEventListener("abort", abort);
      reject(new ApiError(0, "ABORTED", "Upload cancelled."));
    });

    xhr.send(formData);
  });
}
