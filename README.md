# expo-agent-bridge

An MCP server and Expo dev plugin that gives AI coding agents runtime visibility into React Native/Expo apps on iOS Simulator.

AI agents can write mobile code but can't verify it works — they can't see the screen, check navigation state, inspect stores, or observe network traffic. This bridge fixes that.

## Tools

| Tool | Description | Requires Plugin |
|------|-------------|:-:|
| `screenshot` | Capture the simulator screen (full or cropped to a testID) | No* |
| `tap` | Tap by coordinates or testID | No* |
| `list_devices` | List available iOS simulators | No |
| `open_devtools` | Launch React Native DevTools in browser | No |
| `expo_install` | Install Expo-compatible packages via `npx expo install` | No |
| `get_nav_state` | Current route, params, and navigation stack | Yes |
| `get_store_state` | Inspect Zustand/Redux/custom stores | Yes |
| `get_network_log` | Recent fetch requests with headers, bodies, timing | Yes |
| `get_logs` | JavaScript console output | Yes |
| `get_routes` | Full Expo Router route tree | Yes |
| `find_view` | Find a view by testID and get its layout/props | Yes |

\* testID-based screenshot/tap requires the plugin for coordinate resolution.

## Quick Start

### 1. Install the dev plugin in your Expo app

```bash
npm install --save-dev @expo-agent-bridge/plugin
```

Add it to your root layout:

```tsx
// app/_layout.tsx
import { AgentBridge } from "@expo-agent-bridge/plugin";

export default function RootLayout() {
  return (
    <>
      {__DEV__ && <AgentBridge />}
      {/* ... rest of your layout */}
    </>
  );
}
```

### 2. Add the MCP server to your AI agent

**Claude Code** — add to `.claude/settings.json` in your project:

```json
{
  "mcpServers": {
    "expo-agent-bridge": {
      "command": "npx",
      "args": ["@expo-agent-bridge/server"]
    }
  }
}
```

**Cursor** — add via Settings > MCP Servers with the same command.

**Other agents** — any MCP-compatible agent can use the server via stdio transport.

### 3. Run your app and start coding with your agent

Boot an iOS Simulator, run your Expo app (`npx expo start` → press `i`), and start a new agent session. The agent can now screenshot the app, tap UI elements, inspect state, and observe network traffic.

## Architecture

```
Agent ←── MCP (stdio) ──→ Server ←── simctl ──→ iOS Simulator
                                 ←──── WS ────→ Dev Plugin (in app)
```

Two packages in a monorepo:

**`@expo-agent-bridge/server`** runs on your machine as an MCP server (stdio transport). It talks to the iOS Simulator via `xcrun simctl` for screenshots and device management, and uses AppleScript CGEvents for taps (simctl has no native tap command). It also runs a WebSocket server on `localhost:19275` that the dev plugin connects to.

**`@expo-agent-bridge/plugin`** is a headless React component (`<AgentBridge />`) that you add to your Expo app. It connects to the server via WebSocket and handles requests for navigation state, store inspection, network logs, console output, route tree, and view lookup. It patches `fetch` and `console.*` to capture traffic automatically.

Tools like `screenshot`, `tap`, `list_devices`, `open_devtools`, and `expo_install` work without the plugin. Tools that inspect app runtime state (`get_nav_state`, `get_store_state`, `get_network_log`, `get_logs`, `get_routes`, `find_view`) require the plugin to be running in the app.

## Registering State Stores

Expose Zustand or Redux stores to the agent:

```tsx
import { registerStore } from "@expo-agent-bridge/plugin";
import { useAuthStore } from "./useAuthStore";

if (__DEV__) {
  registerStore("auth", useAuthStore);
}
```

The agent can then inspect store state via `get_store_state`:

```
> What's in the auth store?
{ "user": { "id": "abc", "email": "..." }, "isAuthenticated": true }
```

Supports Zustand hooks (with `getState()`), Redux stores (with `getState()`), and plain objects. Use the optional `path` parameter for dot-notation access into deeply nested state (e.g., `user.profile.name`).

## Configuration

| Environment Variable | Default | Description |
|---------------------|---------|-------------|
| `EXPO_BRIDGE_PORT` | `19275` | WebSocket port for server-plugin communication |

The plugin accepts props to match:

```tsx
<AgentBridge port={19275} />
```

To disable network request logging:

```tsx
<AgentBridge networkLogging={false} />
```

## How Tap Works

iOS Simulator has no native tap API. This tool uses AppleScript to find the Simulator's screen element via the macOS accessibility hierarchy (the largest AXGroup child of the Simulator window), calculates the coordinate mapping between logical device points and screen pixels, and sends CGEvent mouse clicks. It handles any Simulator zoom level automatically.

Your Mac may prompt for accessibility permissions the first time — grant them for the process running the MCP server.

## Local Development

```bash
git clone https://github.com/jeffdhooton/expo-agent-bridge
cd expo-agent-bridge
npm install

# Build the server
cd packages/server && npm run build

# Test it works (lists simulators)
echo '{"jsonrpc":"2.0","id":1,"method":"initialize","params":{"protocolVersion":"2025-03-26","capabilities":{},"clientInfo":{"name":"test","version":"0.1.0"}}}
{"jsonrpc":"2.0","id":2,"method":"tools/call","params":{"name":"list_devices","arguments":{"booted_only":true}}}' | node dist/index.js
```

To use a local clone with Claude Code instead of the npm package:

```json
{
  "mcpServers": {
    "expo-agent-bridge": {
      "command": "node",
      "args": ["/path/to/expo-agent-bridge/packages/server/dist/index.js"]
    }
  }
}
```

To develop the plugin against a local Expo app, add a `watchFolders` entry in your app's `metro.config.js`:

```js
const { getDefaultConfig } = require("expo/metro-config");
const path = require("path");

const config = getDefaultConfig(__dirname);

config.watchFolders = [
  path.resolve(__dirname, "../expo-agent-bridge/packages/plugin"),
];

module.exports = config;
```

## Requirements

- macOS (uses `xcrun simctl` and AppleScript)
- Xcode with iOS Simulator
- Node.js 20+
- Expo SDK 50+ (for the plugin)

## Limitations

- **iOS Simulator only** — the plugin-side code is platform-agnostic, but the server currently only has `simctl` and AppleScript adapters. Android support would mean adding an `adb` adapter.
- **`find_view`** — returns layout bounds but does not yet traverse the React fiber tree for deep view hierarchy inspection.
- **testID-based screenshot cropping** — not yet implemented (full-screen screenshots work).

## Contributing

Contributions welcome. The main areas for improvement:

- Android Emulator support (`adb` adapter in the server package)
- Full React fiber tree walking for `find_view`
- testID-based screenshot cropping (query plugin for bounds, crop image)
- Additional agent integrations (Windsurf, Copilot, etc.)

## License

MIT

---

Built by [Jeff Hooton](https://hooton.codes/) · [GitHub](https://github.com/jeffdhooton)
