import type { McpServer } from "@modelcontextprotocol/server";
import * as z from "zod/v4";
import { tapAtCoordinates } from "../tap.js";

export function registerTapTool(server: McpServer): void {
  server.registerTool(
    "tap",
    {
      description:
        "Tap a location on the iOS Simulator screen by coordinates or testID.",
      inputSchema: z.object({
        x: z.number().optional().describe("X coordinate (logical points)"),
        y: z.number().optional().describe("Y coordinate (logical points)"),
        testID: z
          .string()
          .optional()
          .describe("React Native testID to tap. Requires dev plugin."),
        device: z
          .string()
          .optional()
          .describe("Simulator UDID. Defaults to booted device."),
      }),
    },
    async ({ x, y, testID, device }) => {
      if (testID) {
        return {
          content: [
            {
              type: "text" as const,
              text: JSON.stringify({
                error: "plugin_not_connected",
                message:
                  "Tap by testID requires the dev plugin. Use x/y coordinates instead, or ensure the app is running with <AgentBridge />.",
              }),
            },
          ],
          isError: true,
        };
      }

      if (x === undefined || y === undefined) {
        return {
          content: [
            {
              type: "text" as const,
              text: JSON.stringify({
                error: "invalid_params",
                message: "Must provide either (x, y) coordinates or a testID.",
              }),
            },
          ],
          isError: true,
        };
      }

      await tapAtCoordinates(x, y, device);

      return {
        content: [
          {
            type: "text" as const,
            text: JSON.stringify({
              success: true,
              tapped: { x, y },
            }),
          },
        ],
      };
    },
  );
}
