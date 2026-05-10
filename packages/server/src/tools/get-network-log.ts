import type { McpServer } from "@modelcontextprotocol/server";
import * as z from "zod/v4";
import type { PluginClient } from "../plugin-client.js";

export function registerGetNetworkLogTool(
  server: McpServer,
  plugin: PluginClient,
): void {
  server.registerTool(
    "get_network_log",
    {
      description:
        "Get recent network requests and responses captured by the dev plugin.",
      inputSchema: z.object({
        limit: z
          .number()
          .optional()
          .describe("Max entries to return. Default 50."),
        filter: z
          .string()
          .optional()
          .describe("Filter by URL substring."),
        status: z
          .number()
          .optional()
          .describe("Filter by HTTP status code."),
      }),
    },
    async ({ limit, filter, status }) => {
      if (!plugin.isConnected) return plugin.notConnectedError();

      const result = await plugin.request("get_network_log", {
        limit,
        filter,
        status,
      });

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
