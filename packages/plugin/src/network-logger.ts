import type { NetworkEntry } from "./types.js";

const MAX_BUFFER_SIZE = 200;
const MAX_BODY_PREVIEW = 4096;

let buffer: NetworkEntry[] = [];
let requestCounter = 0;
let originalFetch: typeof globalThis.fetch | null = null;
let isPatched = false;

function truncateBody(body: unknown): string {
  if (body === null || body === undefined) return "";
  const str = typeof body === "string" ? body : JSON.stringify(body);
  if (str.length > MAX_BODY_PREVIEW) {
    return str.slice(0, MAX_BODY_PREVIEW) + "…[truncated]";
  }
  return str;
}

function headersToRecord(
  headers: Headers | Record<string, string> | undefined,
): Record<string, string> {
  if (!headers) return {};
  if (headers instanceof Headers) {
    const result: Record<string, string> = {};
    headers.forEach((value, key) => {
      result[key] = value;
    });
    return result;
  }
  return headers;
}

export function patchFetch(): void {
  if (isPatched) return;
  isPatched = true;
  originalFetch = globalThis.fetch;

  globalThis.fetch = async function patchedFetch(
    input: RequestInfo | URL,
    init?: RequestInit,
  ): Promise<Response> {
    const id = `req-${++requestCounter}`;
    const method = init?.method ?? "GET";
    const url =
      typeof input === "string"
        ? input
        : input instanceof URL
          ? input.toString()
          : input.url;
    const startTime = Date.now();

    const entry: NetworkEntry = {
      id,
      method,
      url,
      status: null,
      duration_ms: null,
      request_headers: headersToRecord(
        init?.headers as Record<string, string> | undefined,
      ),
      request_body_preview: truncateBody(init?.body),
      response_headers: {},
      response_body_preview: "",
      timestamp: new Date().toISOString(),
    };

    try {
      const response = await originalFetch!(input, init);
      entry.status = response.status;
      entry.duration_ms = Date.now() - startTime;
      entry.response_headers = headersToRecord(response.headers);

      const cloned = response.clone();
      cloned
        .text()
        .then((text) => {
          entry.response_body_preview = truncateBody(text);
        })
        .catch(() => {});

      pushEntry(entry);
      return response;
    } catch (err) {
      entry.duration_ms = Date.now() - startTime;
      pushEntry(entry);
      throw err;
    }
  };
}

export function unpatchFetch(): void {
  if (originalFetch) {
    globalThis.fetch = originalFetch;
    originalFetch = null;
    isPatched = false;
  }
}

function pushEntry(entry: NetworkEntry): void {
  buffer.push(entry);
  if (buffer.length > MAX_BUFFER_SIZE) {
    buffer = buffer.slice(-MAX_BUFFER_SIZE);
  }
}

export function getNetworkLog(options?: {
  limit?: number;
  filter?: string;
  status?: number;
}): NetworkEntry[] {
  let entries = [...buffer];

  if (options?.filter) {
    const f = options.filter;
    entries = entries.filter((e) => e.url.includes(f));
  }

  if (options?.status !== undefined) {
    const s = options.status;
    entries = entries.filter((e) => e.status === s);
  }

  const limit = options?.limit ?? 50;
  return entries.slice(-limit);
}

export function clearNetworkLog(): void {
  buffer = [];
}
