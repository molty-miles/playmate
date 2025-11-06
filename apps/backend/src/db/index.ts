import { drizzle } from "drizzle-orm/postgres-js";
import postgres from "postgres";
import * as schema from "./schema";
import { logger } from "../utils/logger";

if (!process.env.DATABASE_URL) {
  throw new Error("DATABASE_URL environment variable is required");
}

// Configure postgres client with connection pooling
const queryClient = postgres(process.env.DATABASE_URL, {
  max: 20,                           // Maximum number of connections in the pool
  idle_timeout: 30,                  // Close idle connections after 30 seconds
  connect_timeout: 30,               // Connection timeout in seconds
  max_lifetime: 60 * 30,             // Max connection lifetime: 30 minutes
  // Note: statement_timeout and application_name can be set via connection string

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
