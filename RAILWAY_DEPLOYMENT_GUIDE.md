# Railway Deployment Guide - 1000 Concurrent Players

Quick reference for deploying the optimized backend to Railway with 8GB RAM / 8 vCPU configuration.

## 🚀 Quick Setup (5 Minutes)

### 1. Railway Project Setup

1. Go to [railway.app](https://railway.app) and create new project
2. Select "Deploy from GitHub repo" and connect your repository
3. Select the `apps/backend` directory as the root
4. Choose the **$5/month plan** (8GB RAM, 8 vCPU, 5GB storage)

### 2. Environment Variables

In Railway dashboard, go to **Variables** tab and add:

```bash
# Database (Railway provides this automatically if you add PostgreSQL)
DATABASE_URL=${{Postgres.DATABASE_URL}}

# Node.js
NODE_ENV=production
PORT=3001

# CORS (replace with your frontend URL)
CORS_ORIGIN=https://your-frontend.vercel.app

# Redis (CRITICAL - sign up at upstash.com)
UPSTASH_REDIS_REST_URL=https://your-endpoint.upstash.io
UPSTASH_REDIS_REST_TOKEN=your-token-here

# AI Performance
AI_MOVE_CONCURRENCY=10

# Blockchain
RPC_URL=https://sepolia.base.org
CHAIN_ID=84532
CONTRACT_ADDRESS=your-contract-address

# Wallet Keys (4 separate wallets)
ADMIN_PRIVATE_KEY=0x...
SIGNER_PRIVATE_KEY=0x...
RELAYER_PRIVATE_KEY=0x...
FEE_COLLECTOR_PRIVATE_KEY=0x...

# Optional
SIGNATURE_VALIDITY_MINUTES=30
```

### 3. Add PostgreSQL Database

1. In Railway dashboard, click **+ New**
2. Select **Database** → **PostgreSQL**
3. Railway automatically links it and sets `DATABASE_URL`

### 4. Build Configuration

Railway auto-detects the build. If needed, override in **Settings** → **Build**:

**Build Command**:
```bash
pnpm install && pnpm --filter backend build
```

**Start Command**:
```bash
node --max-old-space-size=6144 --expose-gc --optimize-for-size --gc-interval=100 dist/index.js
```

**Root Directory**: `apps/backend`

### 5. Health Check Configuration

In **Settings** → **Health Check**:
- **Path**: `/health`
- **Timeout**: 30 seconds

### 6. Deploy

Click **Deploy** button. First deployment takes ~3-5 minutes.

## 📊 Post-Deployment Verification

### 1. Check Health

```bash
curl https://your-backend.railway.app/health
# Should return: {"status":"ok","timestamp":"..."}
```

### 2. Check Memory Configuration

```bash
curl https://your-backend.railway.app/api/metrics/memory | jq
```

Expected output:
```json
{
  "success": true,
  "data": {
    "heap": {
      "used": 150,
      "total": 200,
      "limit": 6144,
      "percentage": 2
    },
    "status": "OK"
  }
}
```

✅ Verify `limit: 6144` (6GB heap)

### 3. Check Full Health Status

```bash
curl https://your-backend.railway.app/api/metrics/health | jq
```

Expected checks:
```json
{
  "status": "healthy",
  "checks": {
    "database": { "status": "up" },
    "redis": { "status": "up" },
    "memory": { "heapPercentage": 2, "status": "ok" },
    "aiQueue": { "queueLength": 0, "processing": 0 }
  }
}
```

✅ All checks should show healthy status

## 🔍 Monitoring Setup

### 1. Railway Dashboard Metrics

Monitor these in real-time:
- **Memory**: Should stay < 6.4GB (80%)
- **CPU**: Should stay < 6.4 vCPU (80%)
- **Network**: Track ingress/egress

### 2. Set Up Alerts (Railway Pro)

In **Observability** tab:
1. Add alert for **Memory > 85%**
2. Add alert for **CPU > 90%**
3. Add alert for **Deployment failures**

### 3. Application Logs

View logs in Railway dashboard or via CLI:

```bash
# Install Railway CLI
npm i -g @railway/cli

# Login
railway login

# Stream logs
railway logs
```

Look for these startup messages:
```
✅ Database connection successful
✅ Redis cache initialized successfully
💾 Initial memory: 150MB / 200MB
🚀 Server running on port 3001
🎯 Production optimizations enabled
```

## 🧪 Load Testing

### Before Testing

1. **Warm up the server**:
   ```bash
   # Make a few API calls to warm up
   for i in {1..10}; do
     curl https://your-backend.railway.app/health
     sleep 1
   done
   ```

2. **Verify Redis is working**:
   ```bash
   # Check health endpoint
   curl https://your-backend.railway.app/api/metrics/health | jq '.checks.redis'
   # Should show: {"status":"up","circuit":"closed"}
   ```

### Run Load Test

```bash
cd apps/backend/load-tests

# Set your backend URL
export BASE_URL="https://your-backend.railway.app"
export WS_URL="wss://your-backend.railway.app"

# Run k6 test
k6 run 1000-players-test.js

# OR run Artillery test
artillery run artillery-1000-players.yml --output report.json
artillery report report.json --output report.html
```

### During Load Test - Monitor

Open 3 terminals:

**Terminal 1**: Run the test
```bash
k6 run 1000-players-test.js
```

**Terminal 2**: Watch memory
```bash
watch -n 5 'curl -s https://your-backend.railway.app/api/metrics/memory | jq'
```

**Terminal 3**: Watch health
```bash
watch -n 10 'curl -s https://your-backend.railway.app/api/metrics/health | jq'
```

### Expected Results

✅ **SUCCESS** if you see:
```
✓ socket_connection_success.....: 95.5%  (955/1000)
✓ socket_connection_time........: avg=1.1s  p95=1.7s
✓ api_response_time.............: avg=220ms p95=430ms
  heap_percentage...............: avg=75%   max=88%
  socket_errors.................: 8 total
```

❌ **INVESTIGATE** if you see:
- Error rate > 10%
- Memory > 95%
- Response times > 1s consistently
- Database connection errors

## 🐛 Common Issues & Fixes

### Issue: "Redis connection failed"

**Cause**: Missing or invalid Upstash credentials

**Fix**:
1. Sign up at [upstash.com](https://upstash.com)
2. Create new Redis database
3. Copy REST URL and token
4. Add to Railway environment variables
5. Redeploy

### Issue: "Database connection pool exhausted"

**Cause**: Too many concurrent queries

**Fix**: Already optimized to 20 connections. If still happening:
```bash
# Check Railway PostgreSQL plan
# Ensure it supports 20+ connections
# Upgrade database if needed
```

### Issue: "Memory usage keeps growing"

**Cause**: Possible memory leak or too many cached engines

**Check logs for**:
```
🧹 Cleaned up X idle game engines
💾 Memory: XXXmb / 6144mb (XX%)
```

**Fix**: Restart the service in Railway dashboard

### Issue: "High CPU usage (> 90%)"

**Cause**: Too many AI calculations

**Fix**: Reduce AI concurrency temporarily:
```bash
# In Railway environment variables
AI_MOVE_CONCURRENCY=5  # Down from 10
```

## 🔧 Performance Tuning

### If handling < 500 users consistently

You can save costs by reducing resources:

```bash
# Reduce heap size
# In Railway Settings → Start Command:
node --max-old-space-size=4096 ... dist/index.js

# Reduce AI concurrency
AI_MOVE_CONCURRENCY=5
```

### If approaching 1000 users regularly

Prepare for scaling:

1. **Monitor trends**: Watch memory/CPU growth
2. **Set up alerts**: Get notified before hitting limits
3. **Plan upgrade**: Be ready to upgrade to 16GB plan
4. **Consider horizontal scaling**: Multiple instances + load balancer

### If exceeding 1000 users

**Vertical Scaling** (Easier):
- Upgrade to 16GB RAM plan
- Increase heap: `--max-old-space-size=12288`
- Increase AI: `AI_MOVE_CONCURRENCY=20`

**Horizontal Scaling** (Better):
1. Deploy 2-3 backend instances
2. Use Redis for session sharing
3. Enable sticky sessions for Socket.IO
4. Railway handles load balancing automatically

## 📋 Pre-Launch Checklist

Before going live with mainnet:

- [ ] Redis is enabled and working
- [ ] Database migrations are run
- [ ] All 4 wallet keys are set (different wallets)
- [ ] CORS_ORIGIN matches your frontend domain
- [ ] Health check returns 200 OK
- [ ] Memory limit shows 6144MB
- [ ] Load test passes with > 95% success rate
- [ ] Monitoring/alerts are configured
- [ ] Contract address matches mainnet deployment
- [ ] Rate limiting is re-enabled (uncomment in index.ts)

## 🎯 Success Metrics

Your deployment is successful if:

1. **Availability**: > 99.9% uptime
2. **Performance**: p95 response time < 500ms
3. **Capacity**: Handles 1000 concurrent users
4. **Memory**: Stays < 85% under load
5. **Errors**: < 1% error rate
6. **Database**: Connections stay < 20

## 📞 Support Resources

- **Railway Docs**: https://docs.railway.app
- **Upstash Docs**: https://docs.upstash.com
- **Load Testing**: See `apps/backend/load-tests/README.md`
- **Performance Details**: See `PERFORMANCE_OPTIMIZATIONS.md`

## 🚨 Emergency Procedures

### If server crashes during peak load:

1. **Check Railway logs** for error messages
2. **Restart service** in Railway dashboard
3. **Verify environment variables** are all set
4. **Check database connections** aren't maxed out
5. **Reduce load** temporarily (lower AI_MOVE_CONCURRENCY)

### If memory keeps hitting 100%:

1. **Immediate**: Restart service
2. **Short-term**: Reduce `AI_MOVE_CONCURRENCY` to 5
3. **Long-term**: Upgrade to 16GB plan or implement horizontal scaling

### If database is slow:

1. **Check active connections**: Should be < 20
2. **Review slow queries**: Enable PostgreSQL slow query log
3. **Verify indexes**: Run `EXPLAIN ANALYZE` on slow queries
4. **Consider read replica**: For leaderboard queries

---

**Need help?** Check `PERFORMANCE_OPTIMIZATIONS.md` for detailed troubleshooting.
