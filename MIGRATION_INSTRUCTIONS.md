# Database Migration Instructions

## Quick: Run This SQL on Railway

Since you're already logged into Railway, here's the easiest way to run the migration:

### Method 1: Railway Dashboard (Easiest - 2 minutes)

1. **Go to Railway Dashboard**
   - https://railway.app/project/3756fc68-266b-45c9-9c7e-4faab09a8982

2. **Click on your PostgreSQL database**

3. **Go to "Data" or "Query" tab**

4. **Copy and paste this SQL:**

```sql
-- Migration: Add Farcaster profile fields to users table

-- Step 1: Make farcaster_id nullable (allows wallet-only users)
ALTER TABLE "users" ALTER COLUMN "farcaster_id" DROP NOT NULL;

-- Step 2: Add new Farcaster profile columns
ALTER TABLE "users" ADD COLUMN IF NOT EXISTS "username" varchar(255);
ALTER TABLE "users" ADD COLUMN IF NOT EXISTS "display_name" varchar(255);
ALTER TABLE "users" ADD COLUMN IF NOT EXISTS "pfp_url" text;

-- Step 3: Backfill username for existing users (use truncated wallet address)
UPDATE "users"
SET "username" = SUBSTRING("wallet_address", 1, 10)
WHERE "username" IS NULL;
```

5. **Click "Run" or "Execute"**

6. **Verify it worked:**
```sql
SELECT column_name, data_type, is_nullable
FROM information_schema.columns
WHERE table_name = 'users'
ORDER BY ordinal_position;
```

You should see: `username`, `display_name`, `pfp_url` in the results.

---

### Method 2: Railway CLI (From Terminal)

If Railway CLI is being tricky about service selection, try this:

```bash
# Get list of services
railway list

# Then run migration with explicit DATABASE_URL
railway run --service <your-postgres-service-name> \
  psql \$DATABASE_URL -c "
    ALTER TABLE users ALTER COLUMN farcaster_id DROP NOT NULL;
    ALTER TABLE users ADD COLUMN IF NOT EXISTS username varchar(255);
    ALTER TABLE users ADD COLUMN IF NOT EXISTS display_name varchar(255);
    ALTER TABLE users ADD COLUMN IF NOT EXISTS pfp_url text;
    UPDATE users SET username = SUBSTRING(wallet_address, 1, 10) WHERE username IS NULL;
  "
```

---

### Method 3: Copy SQL File to Railway

```bash
# From the repo root
railway run psql \$DATABASE_URL < apps/backend/drizzle/0002_add_farcaster_profile_fields.sql
```

---

## What This Migration Does

1. **Makes `farcaster_id` nullable**
   - Allows users to sign up with just a wallet (no Farcaster account)
   - Previously: `farcaster_id` was required
   - Now: Can be `NULL` for wallet-only users

2. **Adds three new columns:**
   - `username` (varchar 255) - Farcaster username or wallet shorthand
   - `display_name` (varchar 255) - Farcaster display name
   - `pfp_url` (text) - Profile picture URL from Farcaster

3. **Backfills data for existing users:**
   - Sets `username` to first 10 characters of wallet address
   - For new Farcaster users, this will be overwritten with their real username

---

## Verify Migration Succeeded

After running the migration, check:

```sql
-- Check table structure
\d users

-- Or
SELECT column_name, data_type, is_nullable
FROM information_schema.columns
WHERE table_name = 'users';

-- Check existing data
SELECT id, wallet_address, farcaster_id, username, display_name
FROM users
LIMIT 5;
```

**Expected results:**
- `farcaster_id` shows `YES` for `is_nullable`
- `username`, `display_name`, `pfp_url` columns exist
- Existing users have `username` set to truncated wallet address

---

## Troubleshooting

### "column already exists"
This is fine! The migration uses `IF NOT EXISTS`, so it's safe to run multiple times.

### "violates not-null constraint"
Make sure you run the steps in order. The `ALTER COLUMN farcaster_id DROP NOT NULL` must run first.

### Can't find table "users"
- Check you're connected to the right database
- Verify with: `\dt` (list tables)
- Make sure you ran the initial migrations first

---

## After Migration

Once migration is complete:
1. ✅ Deploy your code to Vercel
2. ✅ Get account association from Farcaster dashboard
3. ✅ Add env vars to Vercel
4. ✅ Test the integration!

See: [DO_THIS_NOW.md](DO_THIS_NOW.md) for next steps.
