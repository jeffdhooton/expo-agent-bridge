import type { McpServer } from "@modelcontextprotocol/server";
import * as z from "zod/v4";
import { getBootedDevice, screenshot } from "../simctl.js";

export function registerScreenshotTool(server: McpServer): void {
  server.registerTool(
    "screenshot",
    {
      description:
        "Capture a screenshot of the iOS Simulator screen. Returns a base64-encoded PNG image.",
      inputSchema: z.object({
        testID: z
          .string()
          .optional()
          .describe(
            "If provided, screenshot only this view (cropped to its bounds). Requires dev plugin.",
          ),
        device: z
          .string()
          .optional()
          .describe("Simulator UDID. Defaults to booted device."),
      }),
    },
    async ({ testID, device }) => {
      if (testID) {
        return {
          content: [
            {
              type: "text" as const,
              text: JSON.stringify({
                error: "plugin_not_connected",
                message:
                  "Screenshot by testID requires the dev plugin. Use without testID for full-screen capture, or ensure the app is running with <AgentBridge />.",
              }),
            },
          ],
          isError: true,
        };
      }

      const udid = await getBootedDevice(device);
      const imageBuffer = await screenshot(udid);
      const base64 = imageBuffer.toString("base64");

      return {
        content: [
          {
            type: "image" as const,
            data: base64,
            mimeType: "image/png",
          },
        ],
      };
    },
  );
}
