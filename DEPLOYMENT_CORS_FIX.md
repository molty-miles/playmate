# CORS Configuration Fix for Production

## Problem
The backend was experiencing CORS errors in production, causing:
1. Constant reconnection loops
2. Socket.io connection failures
3. Replay button not working (returns to homepage)

## Root Cause
The backend CORS configuration was only allowing `http://localhost:3000` by default, blocking requests from the production frontend at `https://onchain-checkers.vercel.app`.

## Solution

### 1. Backend Changes
Updated `/apps/backend/src/index.ts` to support multiple origins via comma-separated `CORS_ORIGIN` environment variable.

**Before:**
```typescript
origin: process.env.CORS_ORIGIN || "http://localhost:3000",
```

**After:**
```typescript
const allowedOrigins = process.env.CORS_ORIGIN
  ? process.env.CORS_ORIGIN.split(",").map((origin) => origin.trim())
  : ["http://localhost:3000", "http://localhost:3001"];

// Use allowedOrigins array in both Socket.IO and Express CORS
```

### 2. Railway Environment Variable Setup

**IMPORTANT**: You need to set the `CORS_ORIGIN` environment variable in Railway:

#### Option 1: Single Production Origin
```bash
railway variables set CORS_ORIGIN="https://onchain-checkers.vercel.app"
```

#### Option 2: Multiple Origins (Development + Production)
```bash
railway variables set CORS_ORIGIN="https://onchain-checkers.vercel.app,http://localhost:3000,http://localhost:3001"
```

### 3. Replay Button Fix
Added better error handling in `GameRoom.tsx`:
- Shows clear error messages when socket is disconnected
- Proper timeout handling (10 seconds)
- Cleanup of event listeners
- Fallback to lobby if callback is missing

## How to Deploy the Fix

### Step 1: Commit and Push Backend Changes
```bash
git add apps/backend/src/index.ts
git commit -m "fix: Add support for multiple CORS origins and improve error handling"
git push
```

### Step 2: Set Railway Environment Variable
```bash
# Navigate to your Railway project or use CLI
railway variables set CORS_ORIGIN="https://onchain-checkers.vercel.app"
```

### Step 3: Redeploy Backend
Railway should automatically redeploy after detecting the changes. If not:
```bash
railway up
```

### Step 4: Verify Fix
1. Open browser console at `https://onchain-checkers.vercel.app`
2. Check for CORS errors - should be gone
3. Test replay button - should create new game instead of returning to homepage
4. Monitor socket connection - should stay connected

## Testing Checklist

- [ ] No CORS errors in browser console
- [ ] Socket.io connects successfully
- [ ] Socket.io stays connected (no reconnection loops)
- [ ] Replay button creates new game in practice mode
- [ ] Replay button creates new game in competitive mode
- [ ] AI resumes after reconnection in practice mode
- [ ] Error messages are clear and helpful

## Environment Variables Reference

### Development
No changes needed - defaults to `localhost:3000` and `localhost:3001`

### Production (Railway)
```bash
CORS_ORIGIN=https://onchain-checkers.vercel.app
```

### Multiple Environments
```bash
CORS_ORIGIN=https://onchain-checkers.vercel.app,https://staging.onchain-checkers.vercel.app,http://localhost:3000
```

## Troubleshooting

### Still seeing CORS errors?
1. Verify `CORS_ORIGIN` is set in Railway: `railway variables`
2. Check Railway logs: `railway logs`
3. Ensure backend redeployed after setting variable
4. Clear browser cache and hard refresh (Ctrl+Shift+R)

### Replay button still not working?
1. Check browser console for error messages
2. Verify socket connection is established
3. Check if `onGameCreated` callback is being called (see console logs)
4. Test with a fresh page load

### Socket keeps disconnecting?
1. Verify CORS is properly configured
2. Check Railway service isn't sleeping (upgrade to paid plan if needed)
3. Monitor Railway logs for backend errors
4. Check network tab in browser dev tools

## Files Changed
- `apps/backend/src/index.ts` - CORS configuration
- `apps/frontend/src/components/GameRoom.tsx` - Replay error handling
- `DEPLOYMENT_CORS_FIX.md` - This documentation

## Related Issues
- Reconnection loop error
- "Page cannot be found" when clicking replay
- xhr poll error in console
- Transport close errors
