import { useEffect, useRef, useCallback } from "react";
import type { BridgeRequest, BridgeResponse } from "./types.js";
import { handleGetNavState } from "./handlers/nav-state.js";
import { handleGetStoreState } from "./handlers/store-state.js";
import { handleGetNetworkLog } from "./handlers/network-log.js";
import { handleGetRoutes } from "./handlers/routes.js";
import { handleGetLogs, startLogCapture, stopLogCapture } from "./handlers/logs.js";
import { handleFindView } from "./handlers/find-view.js";
import { patchFetch, unpatchFetch } from "./network-logger.js";

interface AgentBridgeProps {
  port?: number;
  networkLogging?: boolean;
}

export function AgentBridge({
  port = 19275,
  networkLogging = true,
}: AgentBridgeProps): null {
  const wsRef = useRef<WebSocket | null>(null);
  const reconnectTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const navStateRef = useRef<unknown>(null);
  const routeManifestGetter = useRef<(() => unknown) | null>(null);

  // Try to get navigation state and route manifest from Expo Router
  useEffect(() => {
    try {
      const expoRouter = require("expo-router");
      if (expoRouter._getRouteManifest) {
        routeManifestGetter.current = expoRouter._getRouteManifest;
      }
    } catch {
      // expo-router not available
    }
  }, []);

  const handleRequest = useCallback(
    async (request: BridgeRequest): Promise<BridgeResponse> => {
      const { id, method, params = {} } = request;

      try {
        let result: unknown;

        switch (method) {
          case "find_view":
            result = await handleFindView(
              params as { testID: string },
            );
            break;

          case "get_nav_state":
            result = handleGetNavState(navStateRef.current as any);
            break;

          case "get_store_state":
            result = handleGetStoreState(
              params as { store?: string; path?: string },
            );
            break;

          case "get_network_log":
            result = handleGetNetworkLog(
              params as { limit?: number; filter?: string; status?: number },
            );
            break;

          case "get_routes":
            result = handleGetRoutes(routeManifestGetter.current);
            break;

          case "get_logs":
            result = handleGetLogs(
              params as { lines?: number; filter?: string },
            );
            break;

          default:
            return {
              id,
              error: {
                code: "unknown_method",
                message: `Unknown method: ${method}`,
              },
            };
        }

        return { id, result };
      } catch (err) {
        return {
          id,
          error: {
            code: "handler_error",
            message: err instanceof Error ? err.message : String(err),
          },
        };
      }
    },
    [],
  );

  const connect = useCallback(() => {
    if (reconnectTimer.current) {
      clearTimeout(reconnectTimer.current);
      reconnectTimer.current = null;
    }

    const url = `ws://localhost:${port}`;
    const ws = new WebSocket(url);
    wsRef.current = ws;

    ws.onopen = () => {
      ws.send(JSON.stringify({ type: "plugin_hello", version: "0.1.0" }));
    };

    ws.onmessage = (event: MessageEvent) => {
      let request: BridgeRequest;
      try {
        request = JSON.parse(
          typeof event.data === "string" ? event.data : "",
        );
      } catch {
        return;
      }

      if (!request.id || !request.method) return;

      handleRequest(request).then((response) => {
        if (ws.readyState === WebSocket.OPEN) {
          ws.send(JSON.stringify(response));
        }
      });
    };

    ws.onclose = () => {
      wsRef.current = null;
      reconnectTimer.current = setTimeout(connect, 3000);
    };

    ws.onerror = () => {
      ws.close();
    };
  }, [port, handleRequest]);

  useEffect(() => {
    if (networkLogging) patchFetch();
    startLogCapture();
    connect();

    return () => {
      if (reconnectTimer.current) clearTimeout(reconnectTimer.current);
      wsRef.current?.close();
      wsRef.current = null;
      if (networkLogging) unpatchFetch();
      stopLogCapture();
    };
  }, [connect, networkLogging]);

  return null;
}
