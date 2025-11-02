# Farcaster Integration - Quick Start

## ✅ Integration Complete!

Your Onchain Checkers game is ready for Farcaster Mini App deployment.

---

## 🎯 What You Asked About

### 1. Account Association - Use Farcaster Dashboard ✅

**You were RIGHT!** You don't need to manually generate signatures.

**What to do:**
1. Go to https://warpcast.com/~/developers/mini-apps
2. Find your Mini App (or create one)
3. Click **"Generate account association"** button
4. Copy the three values it gives you
5. Add to Vercel as environment variables:
   - `FARCASTER_ACCOUNT_ASSOCIATION_HEADER`
   - `FARCASTER_ACCOUNT_ASSOCIATION_PAYLOAD`
   - `FARCASTER_ACCOUNT_ASSOCIATION_SIGNATURE`

That's it! No manual signature generation needed.

### 2. Database Migration - Only for New Fields ✅

**You were also RIGHT!** Your database is already set up from previous migrations.

**What needs updating:**
Just 3 new columns for Farcaster profiles:
- `username`
- `display_name`
- `pfp_url`

Plus making `farcaster_id` nullable (so wallet-only users work).

**Migration SQL:**
```sql
ALTER TABLE "users" ALTER COLUMN "farcaster_id" DROP NOT NULL;
ALTER TABLE "users" ADD COLUMN IF NOT EXISTS "username" varchar(255);
ALTER TABLE "users" ADD COLUMN IF NOT EXISTS "display_name" varchar(255);
ALTER TABLE "users" ADD COLUMN IF NOT EXISTS "pfp_url" text;
```

Run this once on your production database (Railway).

---

## 🚀 Deployment (3 Steps)

### 1. Run Database Migration

On Railway (or your PostgreSQL):
```sql
ALTER TABLE "users" ALTER COLUMN "farcaster_id" DROP NOT NULL;
ALTER TABLE "users" ADD COLUMN IF NOT EXISTS "username" varchar(255);
ALTER TABLE "users" ADD COLUMN IF NOT EXISTS "display_name" varchar(255);
ALTER TABLE "users" ADD COLUMN IF NOT EXISTS "pfp_url" text;
```

### 2. Deploy Code

```bash
git add .
git commit -m "Add Farcaster Mini App integration"
git push
```

Vercel will auto-deploy.

### 3. Set Account Association

1. Go to Farcaster developer dashboard
2. Click "Generate account association"
3. Add the 3 values to Vercel environment variables
4. Redeploy

---

## 📁 Files Created

**Main Integration:**
- `apps/frontend/src/contexts/FarcasterContext.tsx` - Auto-detects Farcaster environment
- `apps/frontend/src/app/.well-known/farcaster.json/route.ts` - Manifest endpoint
- `apps/frontend/src/app/providers.tsx` - Hybrid auth (Farcaster + wallet)

**Database:**
- `apps/backend/drizzle/0002_add_farcaster_profile_fields.sql` - Migration
- `apps/backend/src/db/schema.ts` - Updated schema

**Documentation:**
- `FARCASTER_DEPLOYMENT.md` - Detailed deployment guide
- `FARCASTER_QUICK_START.md` - This file
- `FARCASTER_INTEGRATION_GUIDE.md` - Complete reference

---

## 🎮 How It Works

**In Farcaster App:**
- User opens Mini App → Automatically authenticated
- No wallet connection needed
- Profile (username, PFP) loaded from Farcaster
- Socket connects with Farcaster ID

**External Website:**
- User visits website → Shows wallet connect
- User connects wallet → Authenticated
- Socket connects with wallet address
- Farcaster ID is null (wallet-only user)

Both work seamlessly with the same backend!

---

## ⚡ Quick Checklist

- [ ] Run database migration (adds 3 columns)
- [ ] Deploy code to Vercel
- [ ] Go to Farcaster dashboard
- [ ] Click "Generate account association"
- [ ] Add 3 environment variables to Vercel
- [ ] Redeploy
- [ ] Test: Share URL in Farcaster
- [ ] Verify: Mini App launches and authenticates

---

## 🎉 You're Done!

Your game will work:
- ✅ As a Farcaster Mini App (auto-auth with Farcaster profile)
- ✅ As a standalone website (wallet connect)
- ✅ With hybrid authentication
- ✅ Storing both Farcaster and wallet-only users

**Next:** Share your app URL in Farcaster and watch it work! 🚀
