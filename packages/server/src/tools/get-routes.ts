import type { McpServer } from "@modelcontextprotocol/server";
import * as z from "zod/v4";
import type { PluginClient } from "../plugin-client.js";

export function registerGetRoutesTool(
  server: McpServer,
  plugin: PluginClient,
): void {
  server.registerTool(
    "get_routes",
    {
      description:
        "Get the full Expo Router route tree for the app.",
      inputSchema: z.object({}),
    },
    async () => {
      if (!plugin.isConnected) return plugin.notConnectedError();

      const result = await plugin.request("get_routes");

      return {
        content: [
          {
            type: "text" as const,
            text: JSON.stringify(result, null, 2),
          },
        ],
      };
    },
  );
}
