import type { McpServer } from "@modelcontextprotocol/server";
import * as z from "zod/v4";
import type { PluginClient } from "../plugin-client.js";

export function registerFindViewTool(
  server: McpServer,
  plugin: PluginClient,
): void {
  server.registerTool(
    "find_view",
    {
      description:
        "Find a view by testID and return its properties, layout, and children.",
      inputSchema: z.object({
        testID: z.string().describe("The testID to search for"),
      }),
    },
    async ({ testID }) => {
      if (!plugin.isConnected) return plugin.notConnectedError();

      const result = await plugin.request("find_view", { testID });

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
