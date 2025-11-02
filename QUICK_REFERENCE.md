# Farcaster Integration - Quick Reference Card

## 📋 The 4-Step Deploy

### 1️⃣ Neon DB Migration (2 min)
```
https://console.neon.tech/ → SQL Editor → Run this:

ALTER TABLE "users" ALTER COLUMN "farcaster_id" DROP NOT NULL;
ALTER TABLE "users" ADD COLUMN IF NOT EXISTS "username" varchar(255);
ALTER TABLE "users" ADD COLUMN IF NOT EXISTS "display_name" varchar(255);
ALTER TABLE "users" ADD COLUMN IF NOT EXISTS "pfp_url" text;
UPDATE "users" SET "username" = SUBSTRING("wallet_address", 1, 10) WHERE "username" IS NULL;
```

### 2️⃣ Deploy Code (1 min)
```bash
git add .
git commit -m "Add Farcaster Mini App integration"
git push
```

### 3️⃣ Get Account Association (3 min)
```
https://warpcast.com/~/developers/mini-apps
→ Click "Generate account association"
→ Copy: header, payload, signature
```

### 4️⃣ Add to Vercel (2 min)
```
https://vercel.com → Settings → Environment Variables

FARCASTER_ACCOUNT_ASSOCIATION_HEADER=[paste]
FARCASTER_ACCOUNT_ASSOCIATION_PAYLOAD=[paste]
FARCASTER_ACCOUNT_ASSOCIATION_SIGNATURE=[paste]
NEXT_PUBLIC_APP_DOMAIN=onchain-checkers.vercel.app

→ Redeploy
```

---

## 🧪 Test Commands

**Test Manifest:**
```bash
curl https://onchain-checkers.vercel.app/.well-known/farcaster.json
```

**Check Neon Migration:**
```sql
SELECT column_name, is_nullable FROM information_schema.columns WHERE table_name = 'users';
```

---

## 🎯 What Each Part Does

| Component | Purpose |
|-----------|---------|
| **Neon Migration** | Adds 3 fields for Farcaster profiles + makes farcaster_id nullable |
| **Account Association** | JWT proving your Farcaster account owns this app |
| **Manifest Route** | API endpoint serving Mini App config at `/.well-known/farcaster.json` |
| **FarcasterContext** | Detects if running in Farcaster app vs external browser |
| **Hybrid Auth** | Uses Farcaster auth in-app, wallet connect externally |

---

## 📂 Key Files

```
apps/frontend/src/
├── app/.well-known/farcaster.json/route.ts  # Manifest endpoint
├── app/providers.tsx                         # Hybrid auth logic
├── contexts/FarcasterContext.tsx             # Environment detection
└── lib/socket.ts                             # Updated auth types

apps/backend/
├── db/schema.ts                              # Updated users table
└── drizzle/0002_*.sql                        # Migration file
```

---

## ❓ FAQ

**Q: Where do I get those env var values?**
A: Farcaster dashboard generates them. Click "Generate account association" button.

**Q: Can I run the migration multiple times?**
A: Yes! It uses `IF NOT EXISTS` so it's safe.

**Q: Do I need to manually generate signatures?**
A: No! Use Farcaster dashboard's button.

**Q: What if I don't have a Farcaster Mini App yet?**
A: Create one at https://warpcast.com/~/developers/mini-apps

**Q: Will this break my existing users?**
A: No! The migration is backwards compatible. Existing wallet users continue to work.

---

## 🚨 Common Issues

| Issue | Solution |
|-------|----------|
| Empty accountAssociation | Add env vars to Vercel + redeploy |
| "Account association invalid" | Regenerate in Farcaster dashboard |
| Infinite loading | Already fixed in code (sdk.actions.ready() called) |
| Migration error | Check you're on correct Neon database |

---

## 📚 Full Guides

| Guide | Use When |
|-------|----------|
| **[DEPLOY_NOW.md](DEPLOY_NOW.md)** | Ready to deploy |
| **[RUN_NEON_MIGRATION.md](RUN_NEON_MIGRATION.md)** | Need help with DB migration |
| **[ACCOUNT_ASSOCIATION_EXPLAINED.md](ACCOUNT_ASSOCIATION_EXPLAINED.md)** | Confused about env vars |
| **[FARCASTER_DEPLOYMENT.md](FARCASTER_DEPLOYMENT.md)** | Detailed deployment steps |

---

## ✅ Success Criteria

After deployment, you should have:
- ✅ Manifest at `/.well-known/farcaster.json` with valid accountAssociation
- ✅ Sharing URL in Farcaster shows preview with "Play Checkers" button
- ✅ Clicking button launches app (no infinite loading)
- ✅ Users authenticated automatically in Farcaster
- ✅ Wallet connect works on external website
- ✅ Both auth methods work with same backend

---

**Total time: ~10 minutes** ⏱️

**Start here:** [DEPLOY_NOW.md](DEPLOY_NOW.md) 🚀
