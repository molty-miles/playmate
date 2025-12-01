# Load Testing for 1000 Concurrent Players

This directory contains load testing scripts optimized for the Railway backend deployment with **8GB RAM and 8 vCPU**.

## 🎯 Performance Goals

| Metric | Target | Critical Threshold |
|--------|--------|-------------------|
| Concurrent Connections | 1000+ | N/A |
| Socket Connection Time | p95 < 2s | p95 < 5s |
| API Response Time | p95 < 500ms | p95 < 1s |
| Move Submission Latency | p95 < 300ms | p95 < 500ms |
| Error Rate | < 1% | < 5% |
| Memory Usage | < 80% (6.4GB) | < 90% (7.2GB) |
| CPU Usage | < 80% (6.4 vCPU) | < 95% (7.6 vCPU) |

## 🛠️ Prerequisites

### Option 1: K6 (Recommended for WebSocket testing)

```bash
# macOS
brew install k6

# Linux
sudo gpg -k
sudo gpg --no-default-keyring --keyring /usr/share/keyrings/k6-archive-keyring.gpg --keyserver hkp://keyserver.ubuntu.com:80 --recv-keys C5AD17C747E3415A3642D57D77C6C491D6AC1D69
echo "deb [signed-by=/usr/share/keyrings/k6-archive-keyring.gpg] https://dl.k6.io/deb stable main" | sudo tee /etc/apt/sources.list.d/k6.list
sudo apt-get update
sudo apt-get install k6

# Windows
choco install k6
```

### Option 2: Artillery (Simpler, built-in Socket.IO support)

```bash
npm install -g artillery@latest
```

## 🚀 Running Load Tests

### K6 Test (WebSocket + HTTP)

```bash
# Set your backend URL
export BASE_URL="https://your-backend.railway.app"
export WS_URL="wss://your-backend.railway.app"

# Run the test
k6 run --out json=results.json 1000-players-test.js

# For local testing
BASE_URL=http://localhost:3001 WS_URL=ws://localhost:3001 k6 run 1000-players-test.js
```

### Artillery Test (Easier to use)

```bash
# Set your backend URL
export BASE_URL="https://your-backend.railway.app"

# Run the test
artillery run artillery-1000-players.yml --output report.json

# Generate HTML report
artillery report report.json --output report.html
open report.html

# For local testing
BASE_URL=http://localhost:3001 artillery run artillery-1000-players.yml
```

## 📊 Monitoring During Load Tests

### 1. Real-time Memory Monitoring

Open a separate terminal and run:

```bash
# Monitor memory every 5 seconds
watch -n 5 'curl -s https://your-backend.railway.app/api/metrics/memory | jq'
```

### 2. Health Check Monitoring

```bash
# Monitor health continuously
watch -n 10 'curl -s https://your-backend.railway.app/api/metrics/health | jq'
```

### 3. Railway Dashboard

- Open Railway dashboard
- Navigate to your backend service
- Click "Metrics" tab
- Monitor:
  - Memory usage (should stay < 6.4GB / 80%)
  - CPU usage (should stay < 80%)
  - Network I/O

### 4. PostgreSQL Connection Pool

Check active connections:

```bash
# Via psql
psql $DATABASE_URL -c "SELECT count(*) as active_connections FROM pg_stat_activity WHERE state = 'active';"

# Should stay around 15-20 connections (configured max: 20)
```

## 🔍 Interpreting Results

### K6 Metrics

Key metrics to check in the summary:

```
✓ socket_connection_success.....: 95.00%  (950/1000)
✓ socket_connection_time........: avg=1.2s  p95=1.8s
✓ api_response_time.............: avg=250ms p95=450ms
✓ game_creation_time............: avg=500ms p95=900ms
✓ move_submission_time..........: avg=150ms p95=280ms
✗ socket_errors.................: 12 total
```

**Success Criteria:**
- ✅ socket_connection_success > 95%
- ✅ All p95 times meet thresholds
- ✅ socket_errors < 50

### Artillery Report

Check the HTML report for:

1. **Request Rate**: Should reach 100 req/sec during sustained phase
2. **Response Time Distribution**: p95 and p99 should be within targets
3. **Error Rate**: Should be < 5%
4. **Scenario Distribution**: Verify mix matches configuration (70% free-play, 20% health, 10% leaderboard)

## 🐛 Troubleshooting

### High Error Rate (> 5%)

**Possible Causes:**
- Database connection pool exhausted
- Memory limit exceeded
- CPU throttling
- Network timeouts

**Solutions:**
1. Check `/api/metrics/health` for database/memory status
2. Review Railway logs for errors
3. Increase database connection pool if needed
4. Add more aggressive caching

### High Latency (p95 > threshold)

**Possible Causes:**
- Database queries not using indexes
- Missing Redis cache hits
- Slow AI move calculations
- High GC pause times

**Solutions:**
1. Check slow query logs
2. Verify Redis is enabled and working
3. Review AI move queue utilization
4. Monitor GC metrics

### Memory Leaks (memory keeps growing)

**Possible Causes:**
- Game engines not being cleaned up
- Socket.IO connections not properly closed
- Event listeners not removed

**Solutions:**
1. Check game engine cache size in logs
2. Verify socket disconnect handlers are working
3. Force GC: `curl -X POST https://your-backend.railway.app/api/admin/gc` (if implemented)

## 🔧 Optimizing for Higher Load

If you need to handle > 1000 concurrent players:

### 1. Vertical Scaling (Railway)
- Upgrade to 16GB RAM plan
- Increase heap size to 12GB: `--max-old-space-size=12288`
- Keep database pool at 20 (2x vCPU + 4)

### 2. Horizontal Scaling
- Deploy multiple backend instances
- Use Redis for session sharing
- Set up load balancer (Railway handles this)
- Enable sticky sessions for Socket.IO

### 3. Database Optimization
- Consider read replicas for leaderboard queries
- Implement materialized views for stats
- Use pgBouncer for connection pooling

### 4. Caching Strategy
- Increase Redis TTLs for stable data
- Cache game states more aggressively
- Implement CDN for static assets

## 📈 Performance Tuning Reference

### Current Optimizations Applied

1. **Memory**: 6GB heap (was 1GB)
2. **Database Pool**: 20 connections (was 10)
3. **Game Engine Cache**: 50 instances (was 10)
4. **Socket.IO**: Optimized ping/pong intervals
5. **Compression**: Enabled for messages > 1KB
6. **Prepared Statements**: Enabled for query performance

### Environment Variables

```bash
# Required
DATABASE_URL=postgresql://...
UPSTASH_REDIS_REST_URL=https://...
UPSTASH_REDIS_REST_TOKEN=...

# Optional tuning
AI_MOVE_CONCURRENCY=10        # Concurrent AI calculations (default: 5)
NODE_OPTIONS=--max-old-space-size=6144 --expose-gc --optimize-for-size
```

## 📝 Test Scenarios Explained

### Scenario 1: Free-Play Game (70%)
Simulates players creating and playing practice games against AI. This is the most common use case and most resource-intensive (AI calculations).

### Scenario 2: Health Checks (20%)
Simulates monitoring tools and players checking server status. Low resource usage but important for availability.

### Scenario 3: Leaderboard Views (10%)
Simulates players viewing rankings. Tests database query performance and caching.

## 🎓 Best Practices

1. **Always warm-up**: Don't jump to 1000 users immediately
2. **Monitor continuously**: Watch metrics during entire test
3. **Test incrementally**: Start with 100, then 500, then 1000
4. **Use production-like data**: Test with realistic game states
5. **Run multiple times**: Results should be consistent
6. **Test during different times**: Network conditions vary

## 📚 Additional Resources

- [K6 Documentation](https://k6.io/docs/)
- [Artillery Documentation](https://www.artillery.io/docs)
- [Socket.IO Performance Tips](https://socket.io/docs/v4/performance-tuning/)
- [Node.js Memory Management](https://nodejs.org/en/docs/guides/simple-profiling)
