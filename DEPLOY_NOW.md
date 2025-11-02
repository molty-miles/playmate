# 🚀 Deploy Farcaster Integration - Start Here

## Your Stack
- **Database**: Neon DB (PostgreSQL)
- **Backend**: Railway
- **Frontend**: Vercel

---

## Step 1: Run Database Migration (2 minutes)

### Go to Neon Console
1. Visit: https://console.neon.tech/
2. Select your Onchain Checkers project
3. Click **SQL Editor**

### Run This SQL
Copy and paste into the SQL Editor:

```sql
ALTER TABLE "users" ALTER COLUMN "farcaster_id" DROP NOT NULL;
ALTER TABLE "users" ADD COLUMN IF NOT EXISTS "username" varchar(255);
ALTER TABLE "users" ADD COLUMN IF NOT EXISTS "display_name" varchar(255);
ALTER TABLE "users" ADD COLUMN IF NOT EXISTS "pfp_url" text;
UPDATE "users" SET "username" = SUBSTRING("wallet_address", 1, 10) WHERE "username" IS NULL;
```

Click **Run** → Should see success messages ✅

See [RUN_NEON_MIGRATION.md](RUN_NEON_MIGRATION.md) for detailed instructions.

---

## Step 2: Deploy Code (1 minute)

```bash
git add .
git commit -m "Add Farcaster Mini App integration"
git push
```

Vercel will auto-deploy ✅

---

## Step 3: Get Account Association (3 minutes)

### A. Go to Farcaster Developer Dashboard
Visit: https://warpcast.com/~/developers/mini-apps

### B. Create/Find Your Mini App
- Create new Mini App, OR
- Select existing one

### C. Click "Generate Account Association"
You'll see three values:
- `header`
- `payload`
- `signature`

**Copy all three!**

---

## Step 4: Add to Vercel (2 minutes)

### Go to Vercel Settings
https://vercel.com/your-team/onchain-checkers/settings/environment-variables

### Add These Environment Variables

**Variable 1:**
```
Name: FARCASTER_ACCOUNT_ASSOCIATION_HEADER
Value: [paste header from Farcaster]
Environments: ☑ Production ☑ Preview ☑ Development
```

**Variable 2:**
```
Name: FARCASTER_ACCOUNT_ASSOCIATION_PAYLOAD
Value: [paste payload from Farcaster]
Environments: ☑ Production ☑ Preview ☑ Development
```

**Variable 3:**
```
Name: FARCASTER_ACCOUNT_ASSOCIATION_SIGNATURE
Value: [paste signature from Farcaster]
Environments: ☑ Production ☑ Preview ☑ Development
```

**Variable 4 (if not already set):**
```
Name: NEXT_PUBLIC_APP_DOMAIN
Value: onchain-checkers.vercel.app
Environments: ☑ Production ☑ Preview ☑ Development
```

### Redeploy
- Go to **Deployments** tab
- Click **Redeploy** on latest deployment
- Or push a new commit

---

## Step 5: Test Everything (5 minutes)

### A. Test Manifest
```bash
curl https://onchain-checkers.vercel.app/.well-known/farcaster.json
```

**Should return:**
- Valid JSON
- `accountAssociation` with non-empty values
- `name: "Onchain Checkers"`

**If you see empty strings** in `accountAssociation`, check Vercel env vars.

### B. Test in Farcaster
1. Open Warpcast
2. Create new cast
3. Share URL: `https://onchain-checkers.vercel.app/`
4. Check preview shows:
   - ✅ "Onchain Checkers" title
   - ✅ Description
   - ✅ "Play Checkers" button
5. Click button to launch Mini App
6. Verify:
   - ✅ App loads (no infinite spinner)
   - ✅ You're automatically authenticated
   - ✅ Game lobby appears

### C. Test External (Browser)
1. Visit: https://onchain-checkers.vercel.app/
2. Should show wallet connect
3. Connect wallet
4. Verify game works normally

---

## ✅ Deployment Checklist

- [ ] Neon DB migration completed
- [ ] Code deployed to Vercel
- [ ] Got account association from Farcaster
- [ ] Added 3 env vars to Vercel
- [ ] Redeployed Vercel
- [ ] Manifest returns valid JSON
- [ ] Farcaster preview shows correctly
- [ ] Mini App launches without issues
- [ ] Auto-auth works in Farcaster
- [ ] Wallet connect works externally

---

## 🎉 You're Live!

Your game now works as:
- ✅ Farcaster Mini App (with automatic authentication)
- ✅ Standalone website (with wallet connect)
- ✅ Hybrid system supporting both user types

**Share your app in Farcaster communities and watch the players roll in!** 🎮

---

## 📚 More Help

- **Neon Migration Guide**: [RUN_NEON_MIGRATION.md](RUN_NEON_MIGRATION.md)
- **Account Association Explained**: [ACCOUNT_ASSOCIATION_EXPLAINED.md](ACCOUNT_ASSOCIATION_EXPLAINED.md)
- **Full Deployment Guide**: [FARCASTER_DEPLOYMENT.md](FARCASTER_DEPLOYMENT.md)
- **Technical Reference**: [FARCASTER_INTEGRATION_GUIDE.md](FARCASTER_INTEGRATION_GUIDE.md)

---

## 🆘 Troubleshooting

### Manifest shows empty accountAssociation
→ Check Vercel env vars are set and redeployed

### "Account association invalid" in Farcaster
→ Regenerate in Farcaster dashboard and update Vercel

### Infinite loading in Mini App
→ Already fixed in code, check browser console for errors

### Migration failed
→ See [RUN_NEON_MIGRATION.md](RUN_NEON_MIGRATION.md) troubleshooting section
