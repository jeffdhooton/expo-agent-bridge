import { getNetworkLog } from "../network-logger.js";

export function handleGetNetworkLog(params: {
  limit?: number;
  filter?: string;
  status?: number;
}): unknown {
  return getNetworkLog(params);
}
