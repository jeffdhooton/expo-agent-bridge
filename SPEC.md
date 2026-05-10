# expo-agent-bridge

An MCP server and Expo dev plugin that gives AI coding agents (Claude Code, Codex, Cursor) deep runtime insight into running React Native/Expo applications.

## Problem

AI coding agents are blind to mobile app runtime. Unlike web development where agents can open a browser, inspect the DOM, and take screenshots, a running React Native app on a simulator is a black box. Agents can write code but can't verify it rendered correctly, can't see navigation state, can't inspect store values, and can't observe network traffic. This makes mobile development with agents a write-and-pray loop.

Expo offers a paid MCP server ($20/mo) that covers screenshots, tap automation, and log collection. But it lacks deeper state inspection (navigation, stores, network), and paying per-seat across multiple projects adds up. We can build a better tool that we own.

## Architecture

Two packages in one repo:

```
expo-agent-bridge/
├── packages/
│   ├── server/          # @expo-agent-bridge/server — MCP server
│   └── plugin/          # @expo-agent-bridge/plugin — Expo dev plugin
├── package.json         # workspace root
├── tsconfig.json
└── SPEC.md
```

### `@expo-agent-bridge/server` — MCP server

Runs on the developer's machine. Agents connect via stdio (Claude Code, Codex) or streamable HTTP (Cursor, VS Code). The server is the single entry point — agents never talk to the plugin directly.

The server has two communication channels:

1. **iOS Simulator** via `xcrun simctl` — for screenshots, coordinate-based taps, device management
2. **Dev plugin** via WebSocket — for everything that requires app runtime access (testID resolution, state inspection, network logs)

### `@expo-agent-bridge/plugin` — Expo dev plugin

Installed as a dev dependency in each Expo app. Only active in development builds (`__DEV__`). On mount, it starts a lightweight WebSocket server on a configurable port (default `19275`).

The plugin hooks into:
- **React Native view hierarchy** — testID → coordinate resolution, view property inspection
- **Expo Router / React Navigation** — current route, navigation stack, route params
- **State stores** — Zustand, Redux, React Context (via explicit registration)
- **Network layer** — patches `fetch` and `XMLHttpRequest` to log requests/responses

### Communication flow

```
Agent ←──MCP──→ Server ←──simctl──→ iOS Simulator
                       ←───WS────→ Dev Plugin (inside running app)
```

The MCP server determines which channel to use for each tool call:
- `screenshot` (full screen) → simctl
- `screenshot` (by testID) → plugin (get bounds) → simctl (capture) → crop
- `tap` (coordinates) → simctl
- `tap` (testID) → plugin (resolve coordinates) → simctl (tap)
- `find_view` → plugin
- `get_logs` → simctl (native) + Metro stdout (JS)
- `get_nav_state` → plugin
- `get_store_state` → plugin
- `get_network_log` → plugin
- `get_routes` → plugin
- `list_devices` → simctl

## V1 MCP Tools

### `screenshot`

Capture a screenshot of the current simulator screen, or a specific view by testID.

| Parameter | Type | Required | Description |
|-----------|------|----------|-------------|
| `testID` | string | no | If provided, screenshot only this view (cropped to its bounds) |
| `device` | string | no | Simulator UDID. Defaults to booted device |

**Returns:** Base64-encoded PNG image.

**Implementation:**
- Full screen: `xcrun simctl io <device> screenshot <path>`
- By testID: query plugin for view bounds → full screenshot → crop to bounds

---

### `tap`

Tap a location on the simulator screen by coordinates or testID.

| Parameter | Type | Required | Description |
|-----------|------|----------|-------------|
| `x` | number | no | X coordinate |
| `y` | number | no | Y coordinate |
| `testID` | string | no | React Native testID to tap |
| `device` | string | no | Simulator UDID |

Must provide either (`x` + `y`) or `testID`.

**Implementation:**
- By coordinates: `xcrun simctl io <device> tap <x> <y>`
- By testID: query plugin for center coordinates → tap at those coordinates

---

### `find_view`

Find a view by testID and return its properties, layout, and children.

| Parameter | Type | Required | Description |
|-----------|------|----------|-------------|
| `testID` | string | yes | The testID to search for |

**Returns:**
```json
{
  "found": true,
  "testID": "submit-button",
  "type": "TouchableOpacity",
  "props": { "disabled": false, "accessibilityLabel": "Submit" },
  "layout": { "x": 20, "y": 340, "width": 335, "height": 48 },
  "children": [{ "type": "Text", "props": { "children": "Submit" } }]
}
```

**Implementation:** Plugin walks the React Native view hierarchy via `UIManager` or the React DevTools fiber tree.

---

### `get_logs`

Collect recent logs from the native layer and/or JavaScript console.

| Parameter | Type | Required | Description |
|-----------|------|----------|-------------|
| `source` | `"native"` \| `"js"` \| `"all"` | no | Which log source. Default `"all"` |
| `lines` | number | no | Number of recent lines. Default `100` |
| `filter` | string | no | Grep-style filter string |

**Returns:** Array of log entries with timestamp, level, and message.

**Implementation:**
- Native: `xcrun simctl spawn <device> log stream --predicate 'process == "<appname>"'` (captured as a background stream)
- JS: Metro bundler stdout, or plugin captures `console.*` calls

---

### `get_nav_state`

Get the current navigation state from Expo Router or React Navigation.

| Parameter | Type | Required | Description |
|-----------|------|----------|-------------|
| _none_ | | | |

**Returns:**
```json
{
  "currentRoute": "/interview/[id]",
  "params": { "id": "abc-123" },
  "stack": ["/", "/interviews", "/interview/[id]"],
  "index": 2,
  "type": "stack"
}
```

**Implementation:** Plugin accesses the navigation container ref's `getState()` method. For Expo Router, this is the root navigation state. The plugin traverses the state tree to find the focused route.

---

### `get_store_state`

Inspect registered state stores (Zustand, Redux, or custom).

| Parameter | Type | Required | Description |
|-----------|------|----------|-------------|
| `store` | string | no | Store name. If omitted, lists registered stores |
| `path` | string | no | Dot-notation path to a specific slice (e.g., `"user.profile"`) |

**Returns:** The store's current state (or a slice of it). Large values are truncated with a note.

**Implementation:** App code registers stores with the plugin at startup:
```typescript
// In the app's entry point or store setup
import { registerStore } from '@expo-agent-bridge/plugin';

registerStore('auth', useAuthStore);      // Zustand
registerStore('cart', store);             // Redux store
```

The plugin calls `getState()` (Zustand) or `store.getState()` (Redux) on demand and serializes the result. Values over 50KB are truncated.

---

### `get_network_log`

Get recent network requests and responses.

| Parameter | Type | Required | Description |
|-----------|------|----------|-------------|
| `limit` | number | no | Max entries to return. Default `50` |
| `filter` | string | no | Filter by URL substring |
| `status` | number | no | Filter by HTTP status code |

**Returns:**
```json
[
  {
    "id": "req-1",
    "method": "POST",
    "url": "https://api.example.com/interview/turn",
    "status": 200,
    "duration_ms": 342,
    "request_headers": { "content-type": "application/json" },
    "request_body_preview": "{\"message\":\"Tell me about...\"}",
    "response_headers": { "content-type": "application/json" },
    "response_body_preview": "{\"reply\":\"That reminds me of...\"}",
    "timestamp": "2026-05-10T17:30:00Z"
  }
]
```

**Implementation:** Plugin patches global `fetch` and `XMLHttpRequest` at init. Captures method, URL, headers, status, timing, and body previews (first 4KB). Keeps a rolling buffer of the last 200 requests.

---

### `get_routes`

Get the full Expo Router route tree for the app.

| Parameter | Type | Required | Description |
|-----------|------|----------|-------------|
| _none_ | | | |

**Returns:**
```json
{
  "routes": [
    { "path": "/", "type": "layout", "children": [
      { "path": "(tabs)", "type": "layout", "children": [
        { "path": "index", "type": "route" },
        { "path": "interviews", "type": "route" },
        { "path": "settings", "type": "route" }
      ]},
      { "path": "interview/[id]", "type": "route" },
      { "path": "onboarding", "type": "route" }
    ]}
  ]
}
```

**Implementation:** Plugin queries the Expo Router route manifest at runtime. This is static per build — doesn't change during the session.

---

### `list_devices`

List available iOS simulators and their current state.

| Parameter | Type | Required | Description |
|-----------|------|----------|-------------|
| `booted_only` | boolean | no | Only show running simulators. Default `false` |

**Returns:** Array of devices with UDID, name, runtime, and state.

**Implementation:** `xcrun simctl list devices --json`

## Dev Plugin Setup

Minimal setup in each Expo app:

```bash
npx expo install @expo-agent-bridge/plugin --dev
```

```typescript
// app/_layout.tsx (or app entry)
import { AgentBridge } from '@expo-agent-bridge/plugin';

export default function RootLayout() {
  return (
    <>
      {__DEV__ && <AgentBridge port={19275} />}
      {/* ... rest of layout */}
    </>
  );
}
```

Optional store registration:

```typescript
// stores/auth.ts
import { registerStore } from '@expo-agent-bridge/plugin';
import { useAuthStore } from './useAuthStore';

if (__DEV__) {
  registerStore('auth', useAuthStore);
}
```

The `AgentBridge` component:
- Starts the WebSocket server on the specified port
- Hooks into the navigation container
- Patches `fetch`/`XMLHttpRequest` for network logging
- Registers a view hierarchy inspector
- Tears down cleanly on unmount

## MCP Server Setup

```bash
# Install globally or use npx
npm install -g @expo-agent-bridge/server

# Add to Claude Code
claude mcp add expo-agent-bridge -- npx @expo-agent-bridge/server

# Or run directly
npx @expo-agent-bridge/server --port 19275
```

The server auto-discovers the plugin by attempting WebSocket connection to `ws://localhost:19275`. If the plugin isn't running, simctl-only tools (screenshot, tap by coordinates, list_devices) still work. Plugin-dependent tools return a clear error: "Dev plugin not connected. Is the app running with AgentBridge?"

## Key Design Decisions

1. **Direct WebSocket over Expo dev server piggybacking.** Simpler, no dependency on Expo internals, survives Metro restarts, works with any Expo SDK version.

2. **Plugin is a React component (`<AgentBridge />`), not just an import.** Needs access to React context (navigation container, component tree). The component pattern makes lifecycle management natural.

3. **Store registration is explicit, not automatic.** We can't auto-discover Zustand/Redux stores reliably. Explicit registration is one line per store and gives the developer control over what's exposed.

4. **Network patching is opt-in via the AgentBridge component.** Patching `fetch` globally can interfere with some libraries. If it causes issues, it can be disabled via a prop: `<AgentBridge networkLogging={false} />`.

5. **Body previews are capped at 4KB.** Full request/response bodies can be huge (images, audio). The agent gets enough to understand the API interaction without blowing up context.

6. **WebSocket port is configurable.** Default `19275` avoids conflicts with Metro (8081), Expo DevTools (19000-19006), and React DevTools (8097).

7. **iOS Simulator only for v1.** Android support requires different tooling (`adb` instead of `simctl`) but the plugin-side code is platform-agnostic. Adding Android means adding an `adb` adapter to the server.

## Error Handling

- **Plugin not connected:** Tools that require the plugin return `{ error: "plugin_not_connected", message: "..." }` with setup instructions.
- **No booted simulator:** simctl tools return `{ error: "no_simulator", message: "..." }`.
- **testID not found:** `find_view` and testID-based tools return `{ error: "view_not_found", testID: "..." }`.
- **Store not registered:** `get_store_state` returns `{ error: "store_not_registered", available: ["auth", "cart"] }`.

## Testing Strategy

- **Server unit tests:** Mock simctl and WebSocket — verify tool dispatch logic, parameter validation, error handling.
- **Plugin unit tests:** Verify network patching captures requests, store registration works, view hierarchy traversal finds testIDs.
- **Integration tests:** Minimal Expo app with the plugin installed. Server connects, runs each tool, verifies output shape. Can run in CI with iOS Simulator on macOS runners.

## Roadmap (post-v1)

- **Android emulator support** — `adb` adapter for screenshots, taps, logs. Plugin-side code is already platform-agnostic.
- **Physical device support** — requires network discovery (mDNS/Bonjour) since USB debugging uses different protocols.
- **Multi-device connections** — support multiple simultaneous simulators/devices. Tools accept a `device` param (already in the schema) but v1 only manages one connection.
- **Component tree traversal** — walk the full React component tree, not just testID lookups. Useful for agents to understand UI structure without screenshots.
- **Performance profiling** — FPS, JS thread usage, memory. Surface performance regressions to agents.
- **TestFlight crash data** — query App Store Connect API for crash reports.
- **Custom state exposure API** — let app code push arbitrary debug state to the agent (e.g., feature flags, experiment assignments, queue depths).
- **Gesture support** — swipe, long press, pinch. Currently only tap is supported.
- **Text input** — type text into focused fields via simctl.
- **Deep link / URL navigation** — `xcrun simctl openurl` to navigate the app to a specific route.
