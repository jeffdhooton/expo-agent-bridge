import type { NavState } from "../types.js";

type NavigationState = {
  index: number;
  routes: Array<{
    name: string;
    key: string;
    params?: Record<string, unknown>;
    state?: NavigationState;
  }>;
  type?: string;
};

function getActiveRoute(state: NavigationState): {
  name: string;
  params: Record<string, unknown>;
  stack: string[];
} {
  const route = state.routes[state.index];
  const stack = state.routes.map((r) => r.name);

  if (route.state) {
    const nested = getActiveRoute(route.state);
    return {
      name: nested.name,
      params: nested.params,
      stack: [...stack, ...nested.stack],
    };
  }

  return {
    name: route.name,
    params: route.params ?? {},
    stack,
  };
}

export function handleGetNavState(
  navigationState: NavigationState | null,
): NavState | { error: string } {
  if (!navigationState) {
    return { error: "Navigation state not available. Is the app using Expo Router or React Navigation?" };
  }

  const active = getActiveRoute(navigationState);

  return {
    currentRoute: active.name,
    params: active.params,
    stack: active.stack,
    index: navigationState.index,
    type: navigationState.type ?? "stack",
  };
}
