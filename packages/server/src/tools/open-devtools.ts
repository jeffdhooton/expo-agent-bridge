import type { McpServer } from "@modelcontextprotocol/server";
import * as z from "zod/v4";
import { execFile } from "node:child_process";
import { promisify } from "node:util";

const execFileAsync = promisify(execFile);

export function registerOpenDevtoolsTool(server: McpServer): void {
  server.registerTool(
    "open_devtools",
    {
      description:
        "Launch React Native DevTools (debugger, inspector, network tab) for the running Expo app.",
      inputSchema: z.object({}),
    },
    async () => {
      try {
        await execFileAsync("open", ["http://localhost:8081/debugger-frontend"]);

        return {
          content: [
            {
              type: "text" as const,
              text: JSON.stringify({
                success: true,
                message: "React Native DevTools opened in browser",
              }),
            },
          ],
        };
      } catch (err) {
        return {
          content: [
            {
              type: "text" as const,
              text: JSON.stringify({
                error: "devtools_failed",
                message: `Failed to open DevTools: ${err instanceof Error ? err.message : String(err)}`,
              }),
            },
          ],
          isError: true,
        };
      }
    },
  );
}
