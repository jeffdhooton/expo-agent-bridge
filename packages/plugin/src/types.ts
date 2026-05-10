export interface BridgeRequest {
  id: string;
  method: string;
  params?: Record<string, unknown>;
}

export interface BridgeResponse {
  id: string;
  result?: unknown;
  error?: { code: string; message: string };
}

export interface ViewInfo {
  found: boolean;
  testID: string;
  type?: string;
  props?: Record<string, unknown>;
  layout?: { x: number; y: number; width: number; height: number };
  children?: Array<{ type: string; props?: Record<string, unknown> }>;
}

export interface NavState {
  currentRoute: string;
  params: Record<string, unknown>;
  stack: string[];
  index: number;
  type: string;
}

export interface NetworkEntry {
  id: string;
  method: string;
  url: string;
  status: number | null;
  duration_ms: number | null;
  request_headers: Record<string, string>;
  request_body_preview: string;
  response_headers: Record<string, string>;
  response_body_preview: string;
  timestamp: string;
}
