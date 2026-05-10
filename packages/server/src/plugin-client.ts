import { randomUUID } from "node:crypto";
import { WebSocketServer, WebSocket } from "ws";

interface PendingRequest {
  resolve: (value: unknown) => void;
  reject: (error: Error) => void;
  timer: ReturnType<typeof setTimeout>;
}

export class PluginClient {
  private wss: WebSocketServer;
  private socket: WebSocket | null = null;
  private pending = new Map<string, PendingRequest>();
  private connectionReady = false;
  private port: number;

  constructor(port = 19275) {
    this.port = port;
    this.wss = new WebSocketServer({ port, host: "127.0.0.1" });

    this.wss.on("connection", (ws) => {
      this.socket = ws;

      ws.on("message", (data) => {
        let msg: Record<string, unknown>;
        try {
          msg = JSON.parse(data.toString());
        } catch {
          return;
        }

        if (msg.type === "plugin_hello") {
          this.connectionReady = true;
          return;
        }

        const id = msg.id as string;
        const pendingReq = this.pending.get(id);
        if (pendingReq) {
          this.pending.delete(id);
          clearTimeout(pendingReq.timer);

          if (msg.error) {
            pendingReq.reject(
              new Error(
                (msg.error as { message: string }).message ?? "Plugin error",
              ),
            );
          } else {
            pendingReq.resolve(msg.result);
          }
        }
      });

      ws.on("close", () => {
        this.socket = null;
        this.connectionReady = false;
        for (const [id, req] of this.pending) {
          clearTimeout(req.timer);
          req.reject(new Error("Plugin disconnected"));
          this.pending.delete(id);
        }
      });
    });
  }

  get isConnected(): boolean {
    return (
      this.connectionReady &&
      this.socket !== null &&
      this.socket.readyState === WebSocket.OPEN
    );
  }

  async request(
    method: string,
    params?: Record<string, unknown>,
    timeoutMs = 10_000,
  ): Promise<unknown> {
    if (!this.isConnected) {
      throw new Error(
        "Dev plugin not connected. Is the app running with <AgentBridge />?",
      );
    }

    const id = randomUUID();

    return new Promise((resolve, reject) => {
      const timer = setTimeout(() => {
        this.pending.delete(id);
        reject(new Error(`Plugin request timed out after ${timeoutMs}ms`));
      }, timeoutMs);

      this.pending.set(id, { resolve, reject, timer });

      this.socket!.send(
        JSON.stringify({ id, method, params: params ?? {} }),
      );
    });
  }

  notConnectedError(): {
    content: Array<{ type: "text"; text: string }>;
    isError: true;
  } {
    return {
      content: [
        {
          type: "text" as const,
          text: JSON.stringify({
            error: "plugin_not_connected",
            message:
              "Dev plugin not connected. Is the app running with <AgentBridge />?",
          }),
        },
      ],
      isError: true,
    };
  }

  async close(): Promise<void> {
    this.socket?.close();
    this.wss.close();
  }
}
