import type { McpServer } from "@modelcontextprotocol/server";
import * as z from "zod/v4";
import { execFile } from "node:child_process";
import { promisify } from "node:util";

const execFileAsync = promisify(execFile);

export function registerExpoInstallTool(server: McpServer): void {
  server.registerTool(
    "expo_install",
    {
      description:
        "Install Expo-compatible packages using `npx expo install`. Ensures correct versions for the project's Expo SDK.",
      inputSchema: z.object({
        packages: z
          .array(z.string())
          .describe("Package names to install (e.g. ['expo-camera', 'expo-haptics'])"),
        project_dir: z
          .string()
          .optional()
          .describe("Path to the Expo project root. Defaults to current working directory."),
      }),
    },
    async ({ packages, project_dir }) => {
      if (packages.length === 0) {
        return {
          content: [
            {
              type: "text" as const,
              text: JSON.stringify({
                error: "invalid_params",
                message: "Must provide at least one package name.",
              }),
            },
          ],
          isError: true,
        };
      }

      const cwd = project_dir ?? process.cwd();

      try {
        const { stdout, stderr } = await execFileAsync(
          "npx",
          ["expo", "install", ...packages],
          { cwd, timeout: 120_000 },
        );

        return {
          content: [
            {
              type: "text" as const,
              text: JSON.stringify({
                success: true,
                packages,
                output: stdout.trim(),
                warnings: stderr.trim() || undefined,
              }),
            },
          ],
        };
      } catch (err) {
        const execErr = err as { stdout?: string; stderr?: string; message?: string };
        return {
          content: [
            {
              type: "text" as const,
              text: JSON.stringify({
                error: "install_failed",
                packages,
                message: execErr.stderr?.trim() || execErr.message || String(err),
                output: execErr.stdout?.trim() || undefined,
              }),
            },
          ],
          isError: true,
        };
      }
    },
  );
}
