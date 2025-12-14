ALTER TABLE "tournaments" ADD COLUMN "host_wallet" varchar(42) NOT NULL;--> statement-breakpoint
CREATE UNIQUE INDEX IF NOT EXISTS "tournaments_host_name_unique" ON "tournaments" ("host_wallet","name");--> statement-breakpoint
DO $$ BEGIN
 ALTER TABLE "tournaments" ADD CONSTRAINT "tournaments_host_wallet_users_wallet_address_fk" FOREIGN KEY ("host_wallet") REFERENCES "users"("wallet_address") ON DELETE no action ON UPDATE no action;
EXCEPTION
 WHEN duplicate_object THEN null;
END $$;
