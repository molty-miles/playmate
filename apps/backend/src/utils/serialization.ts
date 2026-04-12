/**
 * @fileoverview Shared serialization utilities
 * @module serialization
 */

/**
 * Recursively converts BigInt values to strings so objects can be JSON-serialized.
 * Also converts Date instances to ISO-8601 strings.
 */
export function serializeBigInts(obj: unknown): unknown {
  if (obj === null || obj === undefined) return obj;
  if (obj instanceof Date) return obj.toISOString();
  if (typeof obj === "bigint") return obj.toString();
  if (Array.isArray(obj)) return obj.map(serializeBigInts);
  if (typeof obj === "object") {
    const serialized: Record<string, unknown> = {};
    for (const key in obj as object) {
      serialized[key] = serializeBigInts((obj as Record<string, unknown>)[key]);
    }
    return serialized;
  }
  return obj;
}

/**
 * Normalizes a date-like value into an ISO-8601 string.
 * Returns null if the value is falsy or unparseable.
 */
export function toIsoDateTime(value: unknown): string | null {
  if (!value) return null;
  if (value instanceof Date) return value.toISOString();
  if (typeof value === "string") {
    const date = new Date(value);
    if (Number.isNaN(date.getTime())) return null;
    return date.toISOString();
  }
  return null;
}
