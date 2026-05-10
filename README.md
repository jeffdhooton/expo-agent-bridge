# expo-agent-bridge

An MCP server and Expo dev plugin that gives AI coding agents (Claude Code, Codex, Cursor) runtime visibility into React Native/Expo apps on iOS Simulator.

AI agents can write mobile code but can't verify it works — they can't see the screen, check navigation state, inspect stores, or observe network traffic. This bridge fixes that.

## What It Does

| Tool | Description | Requires Plugin |
|------|-------------|:-:|
| `screenshot` | Capture the simulator screen (full or cropped to a testID) | No* |
| `tap` | Tap by coordinates or testID | No* |
| `list_devices` | List available iOS simulators | No |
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

Or from a local clone:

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

**Cursor** — add via Settings > MCP Servers with the same command.

### 3. Run your app and start coding with your agent

Boot an iOS Simulator, run your Expo app (`npx expo start` → press `i`), and start a new agent session. The agent can now screenshot the app, tap UI elements, inspect state, and observe network traffic.

## Architecture

```
Agent ←──MCP (stdio)──→ Server ←──simctl──→ iOS Simulator
                               ←───WS────→ Dev Plugin (inside app)
```

The MCP server runs on your machine and connects to two channels:

- **simctl** — screenshots, taps, device management (works without the plugin)
- **WebSocket** — the plugin connects to the server on `ws://localhost:19275` for runtime state inspection

The plugin is a headless React component (`<AgentBridge />`) that patches `fetch`, captures `console.*` output, and responds to state queries from the server.

## Optional: Register State Stores

Expose your Zustand or Redux stores to the agent:

```tsx
// stores/auth.ts
import { registerStore } from "@expo-agent-bridge/plugin";
import { useAuthStore } from "./useAuthStore";

if (__DEV__) {
  registerStore("auth", useAuthStore);
}
```

The agent can then inspect store state:

```
> What's in the auth store?
{ "user": { "id": "abc", "email": "..." }, "isAuthenticated": true }
```

## Configuration

| Environment Variable | Default | Description |
|---------------------|---------|-------------|
| `EXPO_BRIDGE_PORT` | `19275` | WebSocket port for server ↔ plugin communication |

The plugin accepts a `port` prop to match:

```tsx
<AgentBridge port={19275} />
```

To disable network request logging (if it interferes with a library):

```tsx
<AgentBridge networkLogging={false} />
```

## How Tap Works

iOS Simulator has no native tap API. This tool uses AppleScript to find the Simulator's screen element via the accessibility hierarchy, calculates the coordinate mapping between logical device points and screen pixels, and sends CGEvent mouse clicks. It handles any Simulator zoom level automatically.

Your Mac may prompt for accessibility permissions the first time.

## Requirements

- macOS (uses `xcrun simctl` and AppleScript)
- Xcode with iOS Simulator
- Node.js 20+
- Expo SDK 50+ (for the plugin)

## Development

```bash
git clone https://github.com/yourusername/expo-agent-bridge
cd expo-agent-bridge
npm install

# Build the server
cd packages/server && npm run build

# Run the server in dev mode
npm run dev
```

## iOS Only (v1)

This version supports iOS Simulator only. The plugin-side code is platform-agnostic — Android support means adding an `adb` adapter to the server package.

## License

MIT
