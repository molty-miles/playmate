import { drizzle } from "drizzle-orm/postgres-js";
import postgres from "postgres";
import * as schema from "./schema";
import { logger } from "../utils/logger";

if (!process.env.DATABASE_URL) {
  throw new Error("DATABASE_URL environment variable is required");
}

// Connection state tracking
let connectionHealthy = true;
let lastConnectionCheck = Date.now();
let reconnectionAttempts = 0;
const MAX_RECONNECTION_ATTEMPTS = 5;
const RECONNECTION_DELAY_MS = 2000;
const HEALTH_CHECK_INTERVAL_MS = 30000; // Check every 30 seconds

// Configure postgres client with connection pooling
// OPTIMIZED FOR 8 vCPU: Connection pool sized for high concurrency
// Rule of thumb: (2 * vCPU cores) + effective_spindle_count
// For 8 vCPU with SSD: 20 connections is optimal
const queryClient = postgres(process.env.DATABASE_URL, {
  max: 20,                           // OPTIMIZED: 20 connections for 8 vCPU (was 10)
  idle_timeout: 30,                  // 30s - aggressive cleanup for high turnover
  connect_timeout: 5,                // 5s - fail fast in production
  max_lifetime: 60 * 10,             // 10min - prevent stale connections in long-lived games

  // Connection health and monitoring
  fetch_types: false,                // Disable automatic type fetching for performance
  prepare: true,                     // ENABLE prepared statements for query performance (cached query plans)

  // Connection event handlers
  onnotice: (notice) => {
    if (process.env.NODE_ENV === 'development') {
      logger.debug('PostgreSQL notice:', notice);
    }
  },

  // Graceful error handling
  onclose: (connection_id) => {
    if (process.env.NODE_ENV === 'development') {
      logger.debug('PostgreSQL connection closed', { connection_id });
    }
    connectionHealthy = false;
  },

  // Connection error handling
  onparameter: (key, value) => {
    if (process.env.NODE_ENV === 'development') {
      logger.debug('PostgreSQL parameter:', { key, value });
    }
  },

  transform: {
    undefined: null,  // Transform undefined to null for PostgreSQL
  },
});

// Create drizzle instance
export const db = drizzle(queryClient, { schema });

// Export postgres client for graceful shutdown
export { queryClient };

/**
 * Check database connection health
 * Returns true if connection is healthy, false otherwise
 */
export async function checkDatabaseHealth(): Promise<boolean> {
  try {
    // Simple query to verify connection is alive
    await queryClient`SELECT 1 as health_check`;
    connectionHealthy = true;
    lastConnectionCheck = Date.now();
    reconnectionAttempts = 0;
    return true;
  } catch (error: any) {
    connectionHealthy = false;
    logger.error('Database health check failed', {
      error: error?.message,
      code: error?.code,
      attempts: reconnectionAttempts
    });
    return false;
  }
}

/**
 * Attempt to reconnect to the database with exponential backoff
 */
async function attemptReconnection(): Promise<boolean> {
  if (reconnectionAttempts >= MAX_RECONNECTION_ATTEMPTS) {
    logger.error('Max reconnection attempts reached. Manual intervention required.');
    return false;
  }

  reconnectionAttempts++;
  const delay = RECONNECTION_DELAY_MS * Math.pow(2, reconnectionAttempts - 1);

  logger.info(`Attempting database reconnection (${reconnectionAttempts}/${MAX_RECONNECTION_ATTEMPTS})`, {
    delayMs: delay
  });

  await new Promise(resolve => setTimeout(resolve, delay));

  const isHealthy = await checkDatabaseHealth();

  if (isHealthy) {
    logger.info('Database reconnection successful');
    return true;
  }

  return attemptReconnection();
}

/**
 * Start periodic health checks
 * This runs in the background and attempts reconnection if connection is lost
 */
export function startConnectionMonitoring(): void {
  // Initial health check
  checkDatabaseHealth().then(healthy => {
    if (healthy) {
      logger.info('Initial database connection verified');
    } else {
      logger.warn('Initial database connection check failed, attempting reconnection');
      attemptReconnection();
    }
  });

  // Periodic health checks
  setInterval(async () => {
    const timeSinceLastCheck = Date.now() - lastConnectionCheck;

    // Only check if we haven't checked recently
    if (timeSinceLastCheck < HEALTH_CHECK_INTERVAL_MS) {
      return;
    }

    const isHealthy = await checkDatabaseHealth();

    if (!isHealthy && connectionHealthy === false) {
      logger.warn('Database connection lost, attempting reconnection');
      await attemptReconnection();
    }
  }, HEALTH_CHECK_INTERVAL_MS);
}

/**
 * Get current connection health status
 */
export function isDatabaseHealthy(): boolean {
  return connectionHealthy;
}

export * from "./schema";
