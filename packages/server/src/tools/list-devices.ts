import type { McpServer } from "@modelcontextprotocol/server";
import * as z from "zod/v4";
import { listDevices } from "../simctl.js";

export function registerListDevicesTool(server: McpServer): void {
  server.registerTool(
    "list_devices",
    {
      description:
        "List available iOS simulators and their current state (name, UDID, runtime, booted/shutdown).",
      inputSchema: z.object({
        booted_only: z
          .boolean()
          .optional()
          .describe("Only show running simulators. Default false."),
      }),
    },
    async ({ booted_only }) => {
      const devices = await listDevices(booted_only ?? false);

      return {
        content: [
          {
            type: "text" as const,
            text: JSON.stringify(devices, null, 2),
          },
        ],
      };
    },
  );
}
