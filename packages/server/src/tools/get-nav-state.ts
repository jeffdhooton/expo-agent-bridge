import type { McpServer } from "@modelcontextprotocol/server";
import * as z from "zod/v4";
import type { PluginClient } from "../plugin-client.js";

export function registerGetNavStateTool(
  server: McpServer,
  plugin: PluginClient,
): void {
  server.registerTool(
    "get_nav_state",
    {
      description:
        "Get the current navigation state from Expo Router or React Navigation.",
      inputSchema: z.object({}),
    },
    async () => {
      if (!plugin.isConnected) return plugin.notConnectedError();

      const result = await plugin.request("get_nav_state");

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
