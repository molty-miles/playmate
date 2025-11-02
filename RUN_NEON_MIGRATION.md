# Run Migration on Neon DB - Quick Guide

## Your Setup
- **Database**: Neon DB (PostgreSQL)
- **Backend**: Railway (connected to Neon)
- **Frontend**: Vercel

## Run the Migration (2 minutes)

### Step 1: Go to Neon Console
Visit: https://console.neon.tech/

### Step 2: Select Your Project
Find the project that contains your Onchain Checkers database

### Step 3: Open SQL Editor
- Click on **SQL Editor** in the left sidebar
- Or look for a "Query" tab

### Step 4: Copy & Paste This SQL

```sql
-- Farcaster Profile Fields Migration
-- Makes farcaster_id nullable and adds 3 new columns

ALTER TABLE "users" ALTER COLUMN "farcaster_id" DROP NOT NULL;

ALTER TABLE "users" ADD COLUMN IF NOT EXISTS "username" varchar(255);

ALTER TABLE "users" ADD COLUMN IF NOT EXISTS "display_name" varchar(255);

ALTER TABLE "users" ADD COLUMN IF NOT EXISTS "pfp_url" text;

UPDATE "users"
SET "username" = SUBSTRING("wallet_address", 1, 10)
WHERE "username" IS NULL;
```

### Step 5: Click "Run" or "Execute"

You should see success messages like:
```
ALTER TABLE
ALTER TABLE
ALTER TABLE
ALTER TABLE
UPDATE X
```

(Where X is the number of existing users updated)

### Step 6: Verify Migration Worked

Run this query in the SQL Editor:

```sql
SELECT column_name, data_type, is_nullable
FROM information_schema.columns
WHERE table_name = 'users'
ORDER BY ordinal_position;
```

**Expected results:**
- `farcaster_id` should show `is_nullable = YES`
- You should see new columns: `username`, `display_name`, `pfp_url`

Or check your existing users:

```sql
SELECT id, wallet_address, farcaster_id, username
FROM users
LIMIT 5;
```

Existing users should now have `username` set to first 10 chars of their wallet address.

---

## Done! ✅

Your database is now ready for Farcaster integration.

**Next steps:**
1. Deploy your code to Vercel (git push)
2. Get account association from Farcaster dashboard
3. Add 3 env vars to Vercel
4. Test!

See [DO_THIS_NOW.md](DO_THIS_NOW.md) for the complete deployment checklist.

---

## Troubleshooting

### "column already exists"
This is fine! It means the column was already added. The migration uses `IF NOT EXISTS` so it's safe to run multiple times.

### "relation 'users' does not exist"
- Make sure you're connected to the correct database
- Check your database list in Neon console
- Verify you ran the initial migrations that created the users table

### "cannot alter column because other objects depend on it"
This is unlikely, but if it happens, you may have foreign key constraints. In that case:
1. Note the constraint name from the error
2. Contact me and we'll create a modified migration

### Need to rollback?
If something goes wrong and you need to undo:

```sql
-- Rollback (only if needed)
ALTER TABLE "users" ALTER COLUMN "farcaster_id" SET NOT NULL;
ALTER TABLE "users" DROP COLUMN IF EXISTS "username";
ALTER TABLE "users" DROP COLUMN IF EXISTS "display_name";
ALTER TABLE "users" DROP COLUMN IF EXISTS "pfp_url";
```

**But you shouldn't need this!** The migration is designed to be safe.
