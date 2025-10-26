import { drizzle } from "drizzle-orm/postgres-js";
import { migrate } from "drizzle-orm/postgres-js/migrator";
import postgres from "postgres";
import * as dotenv from "dotenv";

dotenv.config();

if (!process.env.DATABASE_URL) {
  throw new Error("DATABASE_URL environment variable is required");
}

async function main() {
  console.log("Running migrations...");

  const migrationClient = postgres(process.env.DATABASE_URL!, { max: 1 });
  const db = drizzle(migrationClient);

  await migrate(db, { migrationsFolder: "./drizzle" });

  console.log("✅ Migrations completed!");

  await migrationClient.end();
  process.exit(0);
}

main().catch((error) => {
  console.error("❌ Migration failed:");
  console.error(error);
  process.exit(1);
});
