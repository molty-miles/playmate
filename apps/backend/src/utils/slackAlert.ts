/**
 * Lightweight Slack alert emitter (Option B — no external library).
 *
 * Posts structured messages to a Slack incoming-webhook URL whenever a
 * security-relevant log line is emitted.  Configure via SLACK_WEBHOOK_URL
 * environment variable.  If the variable is absent the module is a no-op,
 * so it is safe to deploy without a Slack workspace configured.
 *
 * Alert keywords (matched against log messages):
 *   SUSPECTED_BOT         — consecutive sub-300ms moves
 *   SUSPECTED_COLLUSION   — two fresh accounts joining the same staked game
 *   SUSPECTED_MATCH_FIX   — competitive game forfeited in under 30 s
 *   AUTO_SETTLEMENT_HELD  — auto-settlement withheld due to suspiciously short game
 *   IP_BLOCKED            — high-fraud IP rejected by IPQualityScore
 *   TURNSTILE_FAILED      — Cloudflare Turnstile verification failed
 */

const ALERT_KEYWORDS = [
  "SUSPECTED_BOT",
  "SUSPECTED_COLLUSION",
  "SUSPECTED_MATCH_FIX",
  "AUTO_SETTLEMENT_HELD",
  "IP_BLOCKED",
  "TURNSTILE_FAILED",
] as const;

// Emoji map — makes Slack messages scannable at a glance
const EMOJI: Record<string, string> = {
  SUSPECTED_BOT: "🤖",
  SUSPECTED_COLLUSION: "🤝",
  SUSPECTED_MATCH_FIX: "🎭",
  AUTO_SETTLEMENT_HELD: "⏸️",
  IP_BLOCKED: "🚫",
  TURNSTILE_FAILED: "🔒",
};

// Debounce repeated identical alerts — avoids Slack rate-limit and noise.
// Key: "{keyword}:{first 60 chars of message}" → last-sent timestamp
const recentAlerts = new Map<string, number>();
const DEBOUNCE_MS = 30_000; // don't re-send the same alert within 30 s

/**
 * Post a message to Slack.  Fire-and-forget — never throws or blocks.
 */
async function postToSlack(text: string): Promise<void> {
  const webhookUrl = process.env.SLACK_WEBHOOK_URL;
  if (!webhookUrl) return;

  try {
    await fetch(webhookUrl, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ text }),
    });
  } catch {
    // Intentionally silent — a broken Slack webhook must never affect gameplay
  }
}

/**
 * Check a log message for security keywords.  If matched, post to Slack
 * (subject to debounce).  Safe to call from the Winston transport callback.
 */
export function maybeAlert(level: string, message: string, meta?: Record<string, unknown>): void {
  if (process.env.SLACK_ALERTS_ENABLED !== "true") return;

  const matched = ALERT_KEYWORDS.find((kw) => message.includes(kw));
  if (!matched) return;

  const dedupeKey = `${matched}:${message.substring(0, 60)}`;
  const lastSent = recentAlerts.get(dedupeKey) ?? 0;
  if (Date.now() - lastSent < DEBOUNCE_MS) return;
  recentAlerts.set(dedupeKey, Date.now());

  const emoji = EMOJI[matched] ?? "⚠️";
  const env = process.env.NODE_ENV ?? "unknown";
  const metaStr = meta && Object.keys(meta).length > 0
    ? `\n\`\`\`${JSON.stringify(meta, null, 2)}\`\`\``
    : "";

  const text = `${emoji} *[${env.toUpperCase()}] ${matched}* (${level.toUpperCase()})\n>${message}${metaStr}`;

  // Fire-and-forget
  postToSlack(text);

  // Evict stale debounce entries to prevent unbounded memory growth
  if (recentAlerts.size > 500) {
    const cutoff = Date.now() - DEBOUNCE_MS * 10;
    for (const [k, ts] of recentAlerts.entries()) {
      if (ts < cutoff) recentAlerts.delete(k);
    }
  }
}
