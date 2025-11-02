# Farcaster Mini App - Quick Deployment Guide

## ✅ What's Already Done

- Frontend code fully integrated with Farcaster SDK
- Hybrid auth (Farcaster in-app, wallet external)
- Manifest endpoint at `/.well-known/farcaster.json`
- All builds passing

---

## 🚀 Deployment Steps (5 Minutes)

### Step 1: Update Database Schema (Production)

Your database needs 3 new fields for Farcaster profiles. Run this SQL on your production database:

```sql
-- Make farcaster_id nullable (allows wallet-only users)
ALTER TABLE "users" ALTER COLUMN "farcaster_id" DROP NOT NULL;

-- Add Farcaster profile fields
ALTER TABLE "users" ADD COLUMN IF NOT EXISTS "username" varchar(255);
ALTER TABLE "users" ADD COLUMN IF NOT EXISTS "display_name" varchar(255);
ALTER TABLE "users" ADD COLUMN IF NOT EXISTS "pfp_url" text;

-- Backfill username for existing users
UPDATE "users"
SET "username" = SUBSTRING("wallet_address", 1, 10)
WHERE "username" IS NULL;
```

**How to run this:**
- **Railway**: Use Railway's database console or CLI
- **Alternatively**: Use the migration file at `apps/backend/drizzle/0002_add_farcaster_profile_fields.sql`

---

### Step 2: Deploy Frontend to Vercel

Add these environment variables in Vercel:

```bash
NEXT_PUBLIC_APP_DOMAIN=onchain-checkers.vercel.app
NEXT_PUBLIC_SOCKET_URL=https://your-backend.railway.app
```

Then deploy:
```bash
git add .
git commit -m "Add Farcaster Mini App integration"
git push  # Vercel auto-deploys
```

---

### Step 3: Set Up Farcaster Account Association (The Easy Way!)

**You DON'T need to manually generate signatures!** Farcaster does this for you:

1. **Go to Farcaster Developer Dashboard**
   - Visit: https://warpcast.com/~/developers/mini-apps
   - Or go to your Farcaster app's settings page

2. **Find "Account Association" Section**
   - Look for a button that says "Generate account association"
   - Click it

3. **Copy the Generated Values**
   - The dashboard will generate three values:
     - `header`
     - `payload`
     - `signature`
   - Copy all three

4. **Add to Vercel Environment Variables**
   ```bash
   FARCASTER_ACCOUNT_ASSOCIATION_HEADER=<paste-header-value>
   FARCASTER_ACCOUNT_ASSOCIATION_PAYLOAD=<paste-payload-value>
   FARCASTER_ACCOUNT_ASSOCIATION_SIGNATURE=<paste-signature-value>
   ```

5. **Redeploy Vercel**
   - Trigger a new deployment
   - Or just push a commit

---

### Step 4: Verify Integration

#### A. Test Manifest Endpoint
```bash
curl https://onchain-checkers.vercel.app/.well-known/farcaster.json
```

Should return JSON with:
- `accountAssociation` (with header, payload, signature filled)
- `name: "Onchain Checkers"`
- `iconUrl`, `homeUrl`, etc.

#### B. Test in Farcaster
1. Share your app URL in a Farcaster cast
2. Verify the preview shows:
   - Title: "Onchain Checkers"
   - Description
   - Image
   - "Play Checkers" button

3. Click to launch the Mini App
4. Verify:
   - No infinite loading (sdk.actions.ready() is called)
   - You're automatically authenticated
   - Socket connects with your Farcaster username

#### C. Test External (Browser)
1. Open `https://onchain-checkers.vercel.app/` in a regular browser
2. Should show wallet connect
3. Connect wallet and verify everything works

---

## 🎯 That's It!

Your Farcaster Mini App integration is complete. The hybrid auth system will:
- Use Farcaster authentication when opened in the Farcaster app
- Fall back to wallet connection when accessed externally
- Store Farcaster profiles (username, display name, PFP) in the database

---

## 📋 Environment Variables Summary

### Vercel (Frontend)
```bash
# Required
NEXT_PUBLIC_APP_DOMAIN=onchain-checkers.vercel.app
NEXT_PUBLIC_SOCKET_URL=https://your-backend.railway.app

# From Farcaster Dashboard (click "Generate account association")
FARCASTER_ACCOUNT_ASSOCIATION_HEADER=<from-dashboard>
FARCASTER_ACCOUNT_ASSOCIATION_PAYLOAD=<from-dashboard>
FARCASTER_ACCOUNT_ASSOCIATION_SIGNATURE=<from-dashboard>
```

### Railway (Backend)
```bash
# Existing variables - no changes needed!
DATABASE_URL=<your-postgres-url>
PORT=3001
NODE_ENV=production
```

---

## ❓ Troubleshooting

### "Account association invalid"
- Did you click "Generate account association" in the Farcaster dashboard?
- Did you copy all three values (header, payload, signature)?
- Did you add them to Vercel environment variables?
- Did you redeploy after adding the variables?

### "Home embed URL not valid"
- This should be fixed automatically once account association is set up
- Verify your manifest is accessible: `curl https://onchain-checkers.vercel.app/.well-known/farcaster.json`
- Check that `homeUrl` in the manifest matches your domain

### "Infinite loading in Mini App"
- Already fixed in the code! (`sdk.actions.ready()` is called in FarcasterContext)
- Make sure you deployed the latest code

### Database migration fails
- If you get "column already exists" errors, that's fine! It means your database already has those fields
- If you get "farcaster_id violates not null constraint", run the ALTER COLUMN statement first

---

## 🎮 What Happens Next

1. **When users open your Mini App in Farcaster:**
   - They're automatically authenticated with their Farcaster profile
   - No wallet connection needed
   - Their username, display name, and PFP are stored
   - They can start playing immediately

2. **When users visit your website directly:**
   - They see the wallet connect prompt
   - After connecting, they can play
   - Their wallet address is stored
   - (Optional) They can later link their Farcaster account

3. **Your database will have:**
   - Users with Farcaster profiles (`farcaster_id`, `username`, etc.)
   - Users with just wallet addresses (`farcaster_id = null`)
   - Users with both (linked accounts)

---

## 🚨 Important Notes

1. **No manual signature generation needed** - Use Farcaster dashboard's button
2. **Database migration is required** - Run the SQL before deploying
3. **Environment variables are critical** - App won't work without account association
4. **Both auth methods work simultaneously** - No conflicts

---

## 📞 Need Help?

- Check the Farcaster docs: https://docs.farcaster.xyz/
- Mini App guide: https://miniapps.farcaster.xyz/
- Verify your setup matches the instructions above
- Make sure all environment variables are set in Vercel

---

**You're ready to launch! 🎉**
