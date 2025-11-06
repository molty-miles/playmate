import { drizzle } from "drizzle-orm/postgres-js";
import { migrate } from "drizzle-orm/postgres-js/migrator";
import postgres from "postgres";
import * as dotenv from "dotenv";
import { logger } from "../utils/logger";

dotenv.config();

if (!process.env.DATABASE_URL) {
  throw new Error("DATABASE_URL environment variable is required");
}

async function main() {
  logger.info("🔄 Running database migrations...");

  const migrationClient = postgres(process.env.DATABASE_URL!, { max: 1 });
  const db = drizzle(migrationClient);

  try {
    await migrate(db, { migrationsFolder: "./drizzle" });
    logger.info("✅ Migrations completed successfully!");
  } catch (error) {
    logger.error("❌ Migration failed:", error);
    throw error;
  } finally {
    await migrationClient.end();
  }

  process.exit(0);
}

main().catch((error) => {
  logger.error("Fatal error during migration:", error);
  process.exit(1);
});
