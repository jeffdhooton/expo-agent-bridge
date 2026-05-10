import { execFile } from "node:child_process";
import { promisify } from "node:util";
import { getBootedDevice, getDeviceScreen } from "./simctl.js";

const execFileAsync = promisify(execFile);

interface ScreenBounds {
  x: number;
  y: number;
  width: number;
  height: number;
}

async function getSimulatorScreenBounds(): Promise<ScreenBounds> {
  const script = `
    const se = Application("System Events");
    const sim = se.processes.byName("Simulator");
    const win = sim.windows[0];
    if (!win) throw new Error("No Simulator window found");
    const children = win.uiElements();

    let screenGroup = null;
    let maxArea = 0;

    for (let i = 0; i < children.length; i++) {
      try {
        if (children[i].role() === "AXGroup") {
          const sz = children[i].size();
          const area = sz[0] * sz[1];
          if (area > maxArea) {
            maxArea = area;
            screenGroup = children[i];
          }
        }
      } catch(e) {}
    }

    if (!screenGroup) throw new Error("Could not find Simulator screen element");

    const pos = screenGroup.position();
    const sz = screenGroup.size();
    JSON.stringify({ x: pos[0], y: pos[1], width: sz[0], height: sz[1] });
  `;

  const { stdout } = await execFileAsync("osascript", [
    "-l",
    "JavaScript",
    "-e",
    script,
  ]);
  return JSON.parse(stdout.trim());
}

async function clickAtScreenCoordinates(
  screenX: number,
  screenY: number,
): Promise<void> {
  const script = `
    ObjC.import('CoreGraphics');
    const point = $.CGPointMake(${screenX}, ${screenY});
    const mouseDown = $.CGEventCreateMouseEvent(
      null, $.kCGEventLeftMouseDown, point, $.kCGMouseButtonLeft
    );
    const mouseUp = $.CGEventCreateMouseEvent(
      null, $.kCGEventLeftMouseUp, point, $.kCGMouseButtonLeft
    );
    $.CGEventPost($.kCGHIDEventTap, mouseDown);
    delay(0.05);
    $.CGEventPost($.kCGHIDEventTap, mouseUp);
    'ok';
  `;

  await execFileAsync("osascript", ["-l", "JavaScript", "-e", script]);
}

export async function tapAtCoordinates(
  x: number,
  y: number,
  deviceUdid?: string,
): Promise<void> {
  const udid = await getBootedDevice(deviceUdid);
  const deviceScreen = await getDeviceScreen(udid);
  const screenBounds = await getSimulatorScreenBounds();

  const scaleX = screenBounds.width / deviceScreen.logicalWidth;
  const scaleY = screenBounds.height / deviceScreen.logicalHeight;

  const screenX = screenBounds.x + x * scaleX;
  const screenY = screenBounds.y + y * scaleY;

  await execFileAsync("osascript", [
    "-e",
    'tell application "Simulator" to activate',
  ]);
  await new Promise((r) => setTimeout(r, 150));

  await clickAtScreenCoordinates(screenX, screenY);
}
