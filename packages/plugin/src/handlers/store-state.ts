import { getStoreState } from "../store-registry.js";

export function handleGetStoreState(params: {
  store?: string;
  path?: string;
}): unknown {
  return getStoreState(params.store, params.path);
}
