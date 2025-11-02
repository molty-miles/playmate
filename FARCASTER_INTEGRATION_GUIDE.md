# Farcaster Mini App Integration Guide

## Overview

Onchain Checkers has been fully integrated as a Farcaster Mini App with hybrid authentication supporting both Farcaster (when inside the app) and external wallet connections.

## Features Implemented

### 1. Farcaster Manifest
- ✅ Created `/.well-known/farcaster.json` API route
- ✅ Account association signature support
- ✅ Mini App configuration with icons and splash screen

### 2. Metadata & Embeds
- ✅ Open Graph metadata for social sharing
- ✅ `fc:miniapp` meta tags for Mini App embedding
- ✅ Twitter Card support
- ✅ Farcaster Frame metadata

### 3. Hybrid Authentication System
- ✅ Farcaster context provider for environment detection
- ✅ Automatic Farcaster user authentication when in-app
- ✅ Fallback to wallet connection for external users
- ✅ Seamless switching between auth methods

### 4. Backend Support
- ✅ Updated database schema to store Farcaster profiles
- ✅ Migration file for schema changes
- ✅ Support for nullable farcaster_id (wallet-only users)
- ✅ Username, display_name, and pfp_url fields

### 5. Build Configuration
- ✅ Node.js 22.11.0+ requirement (Farcaster SDK requirement)
- ✅ All packages build successfully
- ✅ TypeScript types updated for hybrid auth

---

## Environment Variables Setup

### Required for Farcaster Mini App

#### Frontend (Vercel)

```bash
# App Configuration
NEXT_PUBLIC_APP_DOMAIN=onchain-checkers.vercel.app

# Farcaster Configuration
NEXT_PUBLIC_FARCASTER_FID=<your-farcaster-fid>

# Account Association (generate using script below)
FARCASTER_ACCOUNT_ASSOCIATION_HEADER=<generated-header>
FARCASTER_ACCOUNT_ASSOCIATION_PAYLOAD=<generated-payload>
FARCASTER_ACCOUNT_ASSOCIATION_SIGNATURE=<generated-signature>

# Backend Socket URL
NEXT_PUBLIC_SOCKET_URL=https://your-backend.railway.app
```

#### Backend (Railway)

```bash
# Farcaster (only if backend needs to verify signatures)
FARCASTER_PRIVATE_KEY=<your-ed25519-private-key>
```

---

## Generating Account Association Signature

The account association signature is required for the Farcaster manifest. Follow these steps:

### Step 1: Set Environment Variables

Create a `.env.local` file in the repository root:

```bash
NEXT_PUBLIC_FARCASTER_FID=<your-fid>
FARCASTER_PRIVATE_KEY=<your-ed25519-private-key-hex>
NEXT_PUBLIC_APP_DOMAIN=onchain-checkers.vercel.app
```

### Step 2: Run the Generation Script

```bash
pnpm tsx scripts/generate-farcaster-signature.ts
```

### Step 3: Copy Output to Vercel

The script will output three environment variables:

```bash
FARCASTER_ACCOUNT_ASSOCIATION_HEADER="..."
FARCASTER_ACCOUNT_ASSOCIATION_PAYLOAD="..."
FARCASTER_ACCOUNT_ASSOCIATION_SIGNATURE="..."
```

Add these to your Vercel project environment variables:

1. Go to Vercel Project Settings → Environment Variables
2. Add each variable
3. Set scope to "Production" (or All if needed)
4. Redeploy your frontend

---

## Deployment Checklist

### 1. Frontend Deployment (Vercel)

- [ ] Set all required environment variables (see above)
- [ ] Generate and add account association signature
- [ ] Ensure Node.js 22.x is set in Vercel build settings
- [ ] Deploy to production
- [ ] Verify manifest is accessible: `https://onchain-checkers.vercel.app/.well-known/farcaster.json`

### 2. Backend Deployment (Railway)

- [ ] Run database migration: `pnpm --filter @onchain-checkers/backend db:migrate`
- [ ] Ensure Node.js 22.x is configured
- [ ] Deploy updated backend
- [ ] Verify socket connections work with new auth structure

### 3. Database Migration

Run this command on your production database:

```bash
# SSH into Railway or run via Railway CLI
pnpm --filter @onchain-checkers/backend db:migrate
```

Or manually execute the migration SQL:

```sql
-- From: apps/backend/migrations/0002_add_farcaster_profile_fields.sql
ALTER TABLE users ALTER COLUMN farcaster_id DROP NOT NULL;
ALTER TABLE users ADD COLUMN IF NOT EXISTS username VARCHAR(255);
ALTER TABLE users ADD COLUMN IF NOT EXISTS display_name VARCHAR(255);
ALTER TABLE users ADD COLUMN IF NOT EXISTS pfp_url TEXT;
UPDATE users SET username = SUBSTRING(wallet_address, 1, 8) WHERE username IS NULL;
```

### 4. Testing Farcaster Integration

#### Test Manifest
```bash
curl https://onchain-checkers.vercel.app/.well-known/farcaster.json
```

Expected response:
```json
{
  "accountAssociation": {
    "header": "...",
    "payload": "...",
    "signature": "..."
  },
  "version": "1",
  "name": "Onchain Checkers",
  "iconUrl": "https://onchain-checkers.vercel.app/logo.png",
  "homeUrl": "https://onchain-checkers.vercel.app/",
  "description": "Skill-based real-money multiplayer checkers...",
  ...
}
```

#### Test Embed Metadata
Share the URL in Farcaster and verify:
- [ ] Preview shows correct title and description
- [ ] Image displays properly
- [ ] "Play Checkers" button appears
- [ ] Clicking launches the Mini App

#### Test In-App Experience
1. Open Mini App in Farcaster client
2. Verify automatic authentication (no wallet connect needed)
3. Check console for: `🔌 Initializing socket for Farcaster user: <username>`
4. Verify game functionality works
5. Test matchmaking and gameplay

#### Test External Experience
1. Open `https://onchain-checkers.vercel.app/` in browser
2. Verify wallet connection prompt appears
3. Connect wallet and verify authentication
4. Check console for: `🔌 Initializing socket for wallet: 0x...`
5. Verify full game functionality

---

## How the Hybrid Auth Works

### In Farcaster Environment

1. `FarcasterProvider` detects Mini App environment
2. Retrieves user info from Farcaster SDK context
3. Calls `sdk.actions.ready()` to signal app is loaded
4. Socket connects with:
   ```typescript
   {
     farcaster_id: "12345",
     wallet_address: null, // Optional
     username: "alice",
     display_name: "Alice",
     pfp_url: "https://..."
   }
   ```

### In External Environment

1. `FarcasterProvider` detects non-Farcaster environment
2. Falls back to wagmi wallet connection
3. Socket connects with:
   ```typescript
   {
     farcaster_id: null,
     wallet_address: "0x1234...",
     username: undefined,
     display_name: undefined,
     pfp_url: undefined
   }
   ```

### Backend Handling

The backend creates or updates users based on:
- If `farcaster_id` is provided → Farcaster user
- If only `wallet_address` → External wallet user
- Both can be provided for linked accounts

---

## File Structure

### New Files Created

```
apps/frontend/src/
├── contexts/
│   └── FarcasterContext.tsx           # Farcaster environment detection & auth
├── lib/
│   └── farcaster/
│       └── generateAccountAssociation.ts  # Signature generation utility
└── app/
    └── .well-known/
        └── farcaster.json/
            └── route.ts               # Manifest API endpoint

scripts/
└── generate-farcaster-signature.ts    # CLI tool for generating signatures

apps/backend/migrations/
└── 0002_add_farcaster_profile_fields.sql  # Database migration
```

### Modified Files

```
apps/frontend/src/
├── app/
│   ├── layout.tsx                     # Added Farcaster metadata
│   └── providers.tsx                  # Integrated FarcasterProvider & hybrid auth
└── lib/
    └── socket.ts                      # Updated SocketAuthData type

apps/backend/src/db/
└── schema.ts                          # Updated users table schema

package.json files:
├── apps/frontend/package.json         # Added @farcaster/frame-sdk, Node 22+
└── apps/backend/package.json          # Added Node 22+ requirement
```

---

## Troubleshooting

### Issue: Manifest returns empty account association

**Cause**: Environment variables not set in Vercel

**Solution**:
1. Run the signature generation script locally
2. Copy all three `FARCASTER_ACCOUNT_ASSOCIATION_*` variables
3. Add them to Vercel environment variables
4. Redeploy

### Issue: Mini App shows infinite loading screen

**Cause**: `sdk.actions.ready()` not called

**Solution**: Already implemented in `FarcasterContext.tsx:50`. Ensure the provider is wrapping your app in `providers.tsx`.

### Issue: Build fails with module not found

**Cause**: Dependencies not built in monorepo

**Solution**:
```bash
pnpm install
pnpm build
```

### Issue: TypeScript errors about wallet_address type

**Cause**: Old socket type definition cached

**Solution**:
```bash
rm -rf apps/frontend/.next
pnpm --filter @onchain-checkers/frontend build
```

### Issue: Users not authenticated in Farcaster

**Cause**: SDK context not available or provider not initialized

**Solution**:
1. Check browser console for Farcaster SDK errors
2. Verify `FarcasterProvider` is in the provider tree
3. Ensure app is opened via official Farcaster Mini App link

---

## Next Steps

### Recommended Enhancements

1. **Create Custom Embed Image**
   - Design a 1200x800px image (3:2 ratio)
   - Include checkerboard background, logo, and tagline
   - Replace `embed-image.png` with the custom design

2. **Add Farcaster Social Features**
   - Share game results as casts
   - Challenge Farcaster followers
   - Display Farcaster profiles in-game

3. **Implement Farcaster Notifications**
   - Notify users when matched
   - Alert when it's their turn
   - Announce game results

4. **Analytics & Tracking**
   - Track Farcaster vs external users
   - Monitor Mini App engagement
   - Analyze conversion rates

5. **Submit to Farcaster Directory**
   - Verify all requirements met
   - Submit app for indexing
   - Request featured placement

---

## Support & Resources

- **Farcaster Mini App Docs**: https://miniapps.farcaster.xyz/
- **Farcaster SDK**: https://docs.farcaster.xyz/
- **Issue Tracker**: [GitHub Issues]
- **Community**: [Farcaster Developer Channel]

---

## Changelog

### v1.0.0 - Initial Farcaster Integration (2025-02-11)

- ✅ Full Farcaster Mini App manifest
- ✅ Hybrid authentication (Farcaster + Wallet)
- ✅ Account association signature generation
- ✅ Database schema updates for Farcaster profiles
- ✅ Metadata & embed support
- ✅ Node.js 22.11.0+ compatibility
- ✅ Production builds passing
