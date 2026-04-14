import winston from "winston";
import Transport from "winston-transport";
import { maybeAlert } from "./slackAlert";

const logFormat = winston.format.combine(
  winston.format.timestamp({ format: "YYYY-MM-DD HH:mm:ss" }),
  winston.format.errors({ stack: true }),
  winston.format.splat(),
  winston.format.json()
);

const consoleFormat = winston.format.combine(
  winston.format.colorize(),
  winston.format.timestamp({ format: "YYYY-MM-DD HH:mm:ss" }),
  winston.format.printf(
    ({ timestamp, level, message, ...rest }) =>
      `${timestamp} [${level}]: ${message} ${
        Object.keys(rest).length ? JSON.stringify(rest, null, 2) : ""
      }`
  )
);

/**
 * Custom Winston transport that forwards security-relevant log lines to Slack.
 * Only fires for warn/error level entries; debug/info are ignored.
 * Actual posting is handled by maybeAlert() which applies keyword filtering
 * and debouncing — so attaching this transport adds zero overhead for
 * routine log lines.
 */
class SlackAlertTransport extends Transport {
  constructor() {
    super({ level: "warn" }); // only warn and above
  }

  log(info: any, callback: () => void): void {
    setImmediate(() => (this as any).emit("logged", info));

    const { level, message, service, ...meta } = info;
    // Strip internal Winston fields before sending to Slack
    const cleanMeta = { ...meta };
    delete cleanMeta[Symbol.for("level") as any];
    delete cleanMeta[Symbol.for("splat") as any];
    delete cleanMeta.stack; // omit stack traces from Slack (too noisy)

    if (service) cleanMeta.service = service;

    maybeAlert(level, String(message), cleanMeta);
    callback();
  }
}

export const logger = winston.createLogger({
  level: process.env.LOG_LEVEL || "info",
  format: logFormat,
  transports: [
    new winston.transports.Console({
      format: consoleFormat,
    }),
    new SlackAlertTransport() as any,
  ],
});

// Create child loggers for different services
export const createLogger = (service: string) => {
  return logger.child({ service });
};
