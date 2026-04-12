/**
 * Shared socket lookup maps.
 * Extracted to avoid circular imports between index.ts and gameHandlers.ts.
 */

/**
 * O(1) socket lookup by userId.
 * Populated on connect, removed on disconnect (in sockets/index.ts).
 * Used by gameHandlers for rematch socket joins without io.fetchSockets() scans.
 */
export const userSocketMap = new Map<string, string>(); // userId → socketId
