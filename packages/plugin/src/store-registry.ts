type StoreGetter = () => unknown;

const stores = new Map<string, StoreGetter>();

export function registerStore(name: string, store: unknown): void {
  let getter: StoreGetter;

  if (typeof store === "function") {
    const s = store as { getState?: () => unknown };
    if (typeof s.getState === "function") {
      getter = () => s.getState!();
    } else {
      getter = store as StoreGetter;
    }
  } else if (
    store !== null &&
    typeof store === "object" &&
    "getState" in store
  ) {
    getter = () => (store as { getState: () => unknown }).getState();
  } else {
    getter = () => store;
  }

  stores.set(name, getter);
}

export function getStoreState(
  name?: string,
  path?: string,
): { stores?: string[]; state?: unknown; error?: string } {
  if (!name) {
    return { stores: Array.from(stores.keys()) };
  }

  const getter = stores.get(name);
  if (!getter) {
    return {
      error: `store_not_registered`,
      stores: Array.from(stores.keys()),
    };
  }

  let state: unknown;
  try {
    state = getter();
  } catch (e) {
    return { error: `Failed to read store: ${e}` };
  }

  if (path) {
    const parts = path.split(".");
    let current: unknown = state;
    for (const part of parts) {
      if (current === null || current === undefined) break;
      current = (current as Record<string, unknown>)[part];
    }
    state = current;
  }

  const serialized = JSON.stringify(state);
  if (serialized && serialized.length > 50_000) {
    return {
      state: JSON.parse(serialized.slice(0, 50_000)),
      error: "State truncated at 50KB",
    };
  }

  return { state };
}
