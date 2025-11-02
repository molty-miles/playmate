# 🚀 Deploy Farcaster Integration - Do This Now

## Step 1: Run Database Migration (5 minutes)

### Option A: Using Railway CLI (Recommended)

```bash
# 1. Login to Railway
railway login

# 2. Link to your project
railway link -p 3756fc68-266b-45c9-9c7e-4faab09a8982

# 3. Run the migration script
./scripts/run-production-migration.sh
```

### Option B: Using Railway Dashboard

1. Go to https://railway.app/project/3756fc68-266b-45c9-9c7e-4faab09a8982
2. Click on your PostgreSQL database
3. Open the **Data** tab (or Query)
4. Run this SQL:

```sql
ALTER TABLE "users" ALTER COLUMN "farcaster_id" DROP NOT NULL;
ALTER TABLE "users" ADD COLUMN IF NOT EXISTS "username" varchar(255);
ALTER TABLE "users" ADD COLUMN IF NOT EXISTS "display_name" varchar(255);
ALTER TABLE "users" ADD COLUMN IF NOT EXISTS "pfp_url" text;
UPDATE "users" SET "username" = SUBSTRING("wallet_address", 1, 10) WHERE "username" IS NULL;
```

---

## Step 2: Deploy Code (2 minutes)

```bash
git add .
git commit -m "Add Farcaster Mini App integration"
git push
```

Vercel will auto-deploy. ✅

---

## Step 3: Get Account Association from Farcaster (3 minutes)

### 3a. Go to Farcaster Developer Dashboard
- Visit: https://warpcast.com/~/developers/mini-apps
- Or: https://warpcast.com/~/developers (then click Mini Apps)

### 3b. Create or Find Your Mini App
- If you haven't created one yet, click **"Create Mini App"**
- If you already have one, click on it to open settings

### 3c. Generate Account Association
- Look for a button or section labeled **"Account Association"** or **"Generate account association"**
- Click it
- You'll see three values displayed:
  - `header`
  - `payload`
  - `signature`

### 3d. Copy the Values
They'll look like this (these are fake examples):

```
header: eyJhbGciOiJFZERTQSIsInR5cCI6IkpXVCJ9
payload: eyJmaWQiOjEyMzQ1LCJpc3MiOiJvbmNoYWluLWNoZWNrZXJz...
signature: K8f7G9h1J2k3L4m5N6o7P8q9R0s1T2u3V4w5X6y7Z8a9B0c1...
```

**Copy each one** - you'll need all three.

---

## Step 4: Add to Vercel (3 minutes)

### 4a. Open Vercel Dashboard
- Go to: https://vercel.com/your-team/onchain-checkers/settings/environment-variables

### 4b. Add Three Environment Variables

**Variable 1:**
```
Name: FARCASTER_ACCOUNT_ASSOCIATION_HEADER
Value: [paste the header value from Farcaster]
Environment: ☑ Production  ☑ Preview  ☑ Development
```

**Variable 2:**
```
Name: FARCASTER_ACCOUNT_ASSOCIATION_PAYLOAD
Value: [paste the payload value from Farcaster]
Environment: ☑ Production  ☑ Preview  ☑ Development
```

**Variable 3:**
```
Name: FARCASTER_ACCOUNT_ASSOCIATION_SIGNATURE
Value: [paste the signature value from Farcaster]
Environment: ☑ Production  ☑ Preview  ☑ Development
```

**Also add** (if not already there):
```
Name: NEXT_PUBLIC_APP_DOMAIN
Value: onchain-checkers.vercel.app
Environment: ☑ Production  ☑ Preview  ☑ Development
```

### 4c. Redeploy
- Go to **Deployments** tab
- Click **Redeploy** on the latest deployment
- Or just push a new commit: `git commit --allow-empty -m "redeploy" && git push`

---

## Step 5: Test Everything (5 minutes)

### 5a. Test Manifest Endpoint

```bash
curl https://onchain-checkers.vercel.app/.well-known/farcaster.json
```

**Expected:** JSON response with `accountAssociation` containing non-empty `header`, `payload`, `signature`

**If you see empty strings** (""), go back and check Vercel env vars.

### 5b. Test in Farcaster

1. Open Warpcast (or another Farcaster client)
2. Create a new cast
3. Share your app URL: `https://onchain-checkers.vercel.app/`
4. Before posting, check the preview:
   - Should show: "Onchain Checkers" title
   - Should show: Game description
   - Should show: "Play Checkers" button

5. Post the cast (or keep it as draft)
6. Click the "Play Checkers" button
7. Verify:
   - App loads (no infinite spinner)
   - You're automatically authenticated
   - You can see the game lobby

### 5c. Test External Access

1. Open browser: https://onchain-checkers.vercel.app/
2. Should show wallet connect
3. Connect wallet
4. Verify game works normally

---

## ✅ Success Checklist

After completing all steps, verify:

- [ ] Database migration ran successfully (added 3 columns)
- [ ] Code deployed to Vercel
- [ ] Got account association values from Farcaster dashboard
- [ ] Added all 3 env vars to Vercel
- [ ] Redeployed after adding env vars
- [ ] Manifest endpoint returns valid JSON with account association
- [ ] Sharing URL in Farcaster shows proper preview
- [ ] Mini App launches without infinite loading
- [ ] Auto-authenticated in Farcaster app
- [ ] Wallet connect works on external website

---

## 🆘 Need Help?

### If database migration fails:
- Check Railway connection: `railway whoami`
- Try manual SQL in Railway dashboard
- See: [FARCASTER_DEPLOYMENT.md](FARCASTER_DEPLOYMENT.md)

### If manifest shows empty accountAssociation:
- Double-check env vars in Vercel
- Make sure you redeployed after adding them
- See: [ACCOUNT_ASSOCIATION_EXPLAINED.md](ACCOUNT_ASSOCIATION_EXPLAINED.md)

### If Mini App shows infinite loading:
- This should be fixed (sdk.actions.ready() is called)
- Check browser console for errors
- Verify you're using latest deployed code

### If embed preview doesn't show:
- Check manifest is accessible
- Verify account association is valid (non-empty)
- Wait a few minutes for Farcaster to cache the update

---

## 📚 Full Documentation

- **Quick Start**: [FARCASTER_QUICK_START.md](FARCASTER_QUICK_START.md)
- **Deployment Guide**: [FARCASTER_DEPLOYMENT.md](FARCASTER_DEPLOYMENT.md)
- **Account Association Explained**: [ACCOUNT_ASSOCIATION_EXPLAINED.md](ACCOUNT_ASSOCIATION_EXPLAINED.md)
- **Technical Reference**: [FARCASTER_INTEGRATION_GUIDE.md](FARCASTER_INTEGRATION_GUIDE.md)

---

## 🎉 You're Done!

Once all steps are complete, your game will work as a Farcaster Mini App with automatic authentication!

**Next steps after deployment:**
- Share your app in Farcaster communities
- Monitor user adoption
- Consider adding Farcaster-specific features (sharing game results, challenging followers, etc.)

Good luck! 🚀
