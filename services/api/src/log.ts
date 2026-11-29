export type Fields = Record<string, unknown>;

export interface Logger {
  info(msg: string, fields?: Fields): void;
  warn(msg: string, fields?: Fields): void;
  error(msg: string, fields?: Fields): void;
}

/** One JSON object per line, which CloudWatch Logs Insights can query directly. */
export function jsonLogger(base: Fields = {}, write: (line: string) => void = console.log): Logger {
  const emit =
    (level: string) =>
    (msg: string, fields: Fields = {}) =>
      write(JSON.stringify({ level, msg, time: new Date().toISOString(), ...base, ...fields }));
  return { info: emit('info'), warn: emit('warn'), error: emit('error') };
}

export const silentLogger: Logger = { info: () => {}, warn: () => {}, error: () => {} };
