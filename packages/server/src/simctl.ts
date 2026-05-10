import { execFile } from "node:child_process";
import { readFile, unlink } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { promisify } from "node:util";

const execFileAsync = promisify(execFile);

export interface SimDevice {
  udid: string;
  name: string;
  state: string;
  runtime: string;
  isAvailable: boolean;
}

export interface DeviceScreen {
  pixelWidth: number;
  pixelHeight: number;
  scale: number;
  logicalWidth: number;
  logicalHeight: number;
}

export async function listDevices(bootedOnly = false): Promise<SimDevice[]> {
  const { stdout } = await execFileAsync("xcrun", [
    "simctl",
    "list",
    "devices",
    "--json",
  ]);
  const data = JSON.parse(stdout) as {
    devices: Record<string, Array<Record<string, unknown>>>;
  };
  const devices: SimDevice[] = [];

  for (const [runtime, runtimeDevices] of Object.entries(data.devices)) {
    for (const d of runtimeDevices) {
      if (!d.isAvailable) continue;
      if (bootedOnly && d.state !== "Booted") continue;
      devices.push({
        udid: d.udid as string,
        name: d.name as string,
        state: d.state as string,
        runtime: (runtime as string).replace(
          "com.apple.CoreSimulator.SimRuntime.",
          "",
        ),
        isAvailable: d.isAvailable as boolean,
      });
    }
  }

  return devices;
}

export async function getBootedDevice(udid?: string): Promise<string> {
  if (udid) return udid;
  const devices = await listDevices(true);
  if (devices.length === 0) {
    throw new Error("No booted simulator found. Boot a simulator first.");
  }
  return devices[0].udid;
}

export async function screenshot(deviceUdid: string): Promise<Buffer> {
  const tmpPath = join(tmpdir(), `simctl-screenshot-${Date.now()}.png`);
  try {
    await execFileAsync("xcrun", [
      "simctl",
      "io",
      deviceUdid,
      "screenshot",
      tmpPath,
    ]);
    return await readFile(tmpPath);
  } finally {
    await unlink(tmpPath).catch(() => {});
  }
}

export async function getDeviceScreen(
  deviceUdid: string,
): Promise<DeviceScreen> {
  const { stdout } = await execFileAsync("xcrun", [
    "simctl",
    "io",
    deviceUdid,
    "enumerate",
  ]);

  const lcdSection = stdout.match(
    /\(\d+\) LCD:[\s\S]*?(?=\(\d+\) |Connected Screens:|$)/,
  );
  if (!lcdSection) {
    throw new Error("Could not find LCD display info for device");
  }

  const pixelMatch = lcdSection[0].match(
    /Pixel Size:\s*\{(\d+),\s*(\d+)\}/,
  );
  const scaleMatch = lcdSection[0].match(
    /Preferred UI Scale:\s*(\d+)/,
  );

  if (!pixelMatch || !scaleMatch) {
    throw new Error("Could not parse device screen dimensions");
  }

  const pixelWidth = parseInt(pixelMatch[1], 10);
  const pixelHeight = parseInt(pixelMatch[2], 10);
  const scale = parseInt(scaleMatch[1], 10);

  return {
    pixelWidth,
    pixelHeight,
    scale,
    logicalWidth: pixelWidth / scale,
    logicalHeight: pixelHeight / scale,
  };
}
