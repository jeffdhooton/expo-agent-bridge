import type { McpServer } from "@modelcontextprotocol/server";
import * as z from "zod/v4";
import type { PluginClient } from "../plugin-client.js";

export function registerGetLogsTool(
  server: McpServer,
  plugin: PluginClient,
): void {
  server.registerTool(
    "get_logs",
    {
      description:
        "Collect recent JavaScript console logs from the running app.",
      inputSchema: z.object({
        source: z
          .enum(["native", "js", "all"])
          .optional()
          .describe('Which log source. Default "all". Currently only "js" is supported via the plugin.'),
        lines: z
          .number()
          .optional()
          .describe("Number of recent lines. Default 100."),
        filter: z
          .string()
          .optional()
          .describe("Grep-style filter string."),
      }),
    },
    async ({ lines, filter }) => {
      if (!plugin.isConnected) return plugin.notConnectedError();

      const result = await plugin.request("get_logs", {
        lines,
        filter,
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
