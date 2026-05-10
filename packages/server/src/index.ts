#!/usr/bin/env node

import { McpServer, StdioServerTransport } from "@modelcontextprotocol/server";
import { PluginClient } from "./plugin-client.js";
import { registerFindViewTool } from "./tools/find-view.js";
import { registerGetLogsTool } from "./tools/get-logs.js";
import { registerGetNavStateTool } from "./tools/get-nav-state.js";
import { registerGetNetworkLogTool } from "./tools/get-network-log.js";
import { registerGetRoutesTool } from "./tools/get-routes.js";
import { registerGetStoreStateTool } from "./tools/get-store-state.js";
import { registerExpoInstallTool } from "./tools/expo-install.js";
import { registerListDevicesTool } from "./tools/list-devices.js";
import { registerOpenDevtoolsTool } from "./tools/open-devtools.js";
import { registerScreenshotTool } from "./tools/screenshot.js";
import { registerTapTool } from "./tools/tap.js";

const PLUGIN_PORT = parseInt(process.env.EXPO_BRIDGE_PORT ?? "19275", 10);

const server = new McpServer({
  name: "expo-agent-bridge",
  version: "0.1.0",
});

const plugin = new PluginClient(PLUGIN_PORT);

// Standalone tools (work without plugin)
registerScreenshotTool(server);
registerTapTool(server);
registerListDevicesTool(server);
registerOpenDevtoolsTool(server);
registerExpoInstallTool(server);

// Plugin-dependent tools
registerFindViewTool(server, plugin);
registerGetNavStateTool(server, plugin);
registerGetStoreStateTool(server, plugin);
registerGetNetworkLogTool(server, plugin);
registerGetRoutesTool(server, plugin);
registerGetLogsTool(server, plugin);

async function main() {
  const transport = new StdioServerTransport();
  await server.connect(transport);
}

main().catch((err) => {
  console.error("Server failed to start:", err);
  process.exit(1);
});
