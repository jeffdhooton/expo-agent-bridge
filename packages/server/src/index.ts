#!/usr/bin/env node

import { McpServer, StdioServerTransport } from "@modelcontextprotocol/server";
import { registerListDevicesTool } from "./tools/list-devices.js";
import { registerScreenshotTool } from "./tools/screenshot.js";
import { registerTapTool } from "./tools/tap.js";

const server = new McpServer({
  name: "expo-agent-bridge",
  version: "0.1.0",
});

registerScreenshotTool(server);
registerTapTool(server);
registerListDevicesTool(server);

async function main() {
  const transport = new StdioServerTransport();
  await server.connect(transport);
}

main().catch((err) => {
  console.error("Server failed to start:", err);
  process.exit(1);
});
