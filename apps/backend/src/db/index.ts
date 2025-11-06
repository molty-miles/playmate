import { drizzle } from "drizzle-orm/postgres-js";
import postgres from "postgres";
import * as schema from "./schema";
import { logger } from "../utils/logger";

if (!process.env.DATABASE_URL) {
  throw new Error("DATABASE_URL environment variable is required");
}

// Configure postgres client with connection pooling
// Optimized for real-time gameplay with concurrent connections
const queryClient = postgres(process.env.DATABASE_URL, {
  max: 50,                           // Increased from 20 to handle concurrent gameplay
  idle_timeout: 120,                 // Increased from 30s to 2min - reduce reconnection overhead
  connect_timeout: 10,               // Reduced from 30s to 10s - fail faster
  max_lifetime: 60 * 30,             // Max connection lifetime: 30 minutes

  // Connection health and monitoring
  fetch_types: false,                // Disable automatic type fetching for performance
  prepare: false,                    // Disable prepared statements for serverless compatibility

  // Connection event handlers
  onnotice: (notice) => {
    if (process.env.NODE_ENV === 'development') {
      logger.debug('PostgreSQL notice:', notice);
    }
  },

  // Graceful error handling
  onclose: () => {
    if (process.env.NODE_ENV === 'development') {
      logger.info('PostgreSQL connection closed');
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

export * from "./schema";
