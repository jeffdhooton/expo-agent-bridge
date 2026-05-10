import type { McpServer } from "@modelcontextprotocol/server";
import * as z from "zod/v4";
import type { PluginClient } from "../plugin-client.js";

export function registerGetStoreStateTool(
  server: McpServer,
  plugin: PluginClient,
): void {
  server.registerTool(
    "get_store_state",
    {
      description:
        "Inspect registered state stores (Zustand, Redux, or custom). Omit store name to list available stores.",
      inputSchema: z.object({
        store: z
          .string()
          .optional()
          .describe("Store name. If omitted, lists registered stores."),
        path: z
          .string()
          .optional()
          .describe(
            'Dot-notation path to a specific slice (e.g., "user.profile").',
          ),
      }),
    },
    async ({ store, path }) => {
      if (!plugin.isConnected) return plugin.notConnectedError();

      const result = await plugin.request("get_store_state", {
        store,
        path,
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
