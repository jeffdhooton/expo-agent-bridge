interface LogEntry {
  timestamp: string;
  level: "log" | "warn" | "error" | "info" | "debug";
  message: string;
}

const MAX_LOG_BUFFER = 500;
let logBuffer: LogEntry[] = [];
let isCapturing = false;

const originalConsole = {
  log: console.log,
  warn: console.warn,
  error: console.error,
  info: console.info,
  debug: console.debug,
};

export function startLogCapture(): void {
  if (isCapturing) return;
  isCapturing = true;

  for (const level of ["log", "warn", "error", "info", "debug"] as const) {
    const original = originalConsole[level];
    console[level] = (...args: unknown[]) => {
      const message = args
        .map((a) =>
          typeof a === "string" ? a : JSON.stringify(a),
        )
        .join(" ");

      logBuffer.push({
        timestamp: new Date().toISOString(),
        level,
        message,
      });

      if (logBuffer.length > MAX_LOG_BUFFER) {
        logBuffer = logBuffer.slice(-MAX_LOG_BUFFER);
      }

      original.apply(console, args);
    };
  }
}

export function stopLogCapture(): void {
  if (!isCapturing) return;
  isCapturing = false;

  for (const level of ["log", "warn", "error", "info", "debug"] as const) {
    console[level] = originalConsole[level];
  }
}

export function handleGetLogs(params: {
  lines?: number;
  filter?: string;
}): LogEntry[] {
  let entries = [...logBuffer];

  if (params.filter) {
    const f = params.filter.toLowerCase();
    entries = entries.filter((e) =>
      e.message.toLowerCase().includes(f),
    );
  }

  const lines = params.lines ?? 100;
  return entries.slice(-lines);
}
