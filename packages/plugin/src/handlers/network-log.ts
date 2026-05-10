import { getNetworkLog } from "../network-logger";

export function handleGetNetworkLog(params: {
  limit?: number;
  filter?: string;
  status?: number;
}): unknown {
  return getNetworkLog(params);
}
