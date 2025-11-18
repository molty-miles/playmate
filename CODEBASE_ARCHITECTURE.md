# Onchain Checkers - Codebase Architecture & Optimization Analysis

## EXECUTIVE SUMMARY

This is a **monorepo** using **pnpm workspaces** and **Turbo** for build orchestration. The application is a Farcaster Mini App for skill-based checkers on the Base blockchain.

### Architecture Overview:
- **Frontend**: Next.js 14 (App Router) + React 18
- **Backend**: Express + Socket.IO server
- **Database**: PostgreSQL with Drizzle ORM
- **Real-time**: Socket.IO for gameplay
- **Blockchain**: Viem + Wagmi for wallet integration

---

## FRONTEND ANALYSIS

### Next.js Configuration
**File**: `/apps/frontend/next.config.js`

```javascript
✅ Transpiles shared packages (game-engine, shared-types)
✅ Webpack fallback configuration for browser incompatibilities
✅ Cache headers for static images (31536000s = 1 year)
✅ Frame options for Farcaster embedding (ALLOWALL)
```

**Status**: Minimal - basic setup without advanced optimizations

### Routing Architecture
- **Router Type**: App Router (Next.js 13+)
- **Pages**:
  - `/` - Main lobby/dashboard (client component)
  - `/join/[code]` - Game invite handling
  - `/api/health` - Health check endpoint
  - `/api/farcaster/webhook` - Webhook receiver

**Status**: Client-heavy (all main views are "use client")

### Component Structure & Sizing
```
GameRoom.tsx        1,176 lines  - LARGEST (game board + state management)
Dashboard.tsx       707 lines    - Stats/leaderboard display
Lobby.tsx           611 lines    - Game creation/matchmaking UI
ActiveGames.tsx     512 lines    - Game list management
CheckersBoard.tsx   298 lines    - Board rendering (with caching)
BackgroundMusic.tsx 207 lines    - Audio system
FreePlayLobby.tsx   194 lines    - Practice mode
ChatPanel.tsx       190 lines    - In-game chat
ErrorBoundary.tsx   175 lines    - Error handling
```

**Issue**: GameRoom is too large (1,176 lines) - prime candidate for code splitting

### Dependencies (Performance-Related)
```json
{
  "@tanstack/react-query": "^5.17.15"   - Server state management
  "wagmi": "^2.5.7"                     - Wallet management (heavy)
  "viem": "^2.7.6"                      - Ethereum library
  "socket.io-client": "^4.6.0"          - Real-time communication
  "zustand": "^4.5.0"                   - Client state (lightweight)
  "embla-carousel-react": "^8.6.0"      - Carousel for game history
  "@radix-ui/*": "Multiple packages"    - UI components
  "lucide-react": "^0.303.0"             - Icons
  "tailwindcss": "^3.4.1"                - Styling
}
```

**Observations**:
- Wagmi + Viem are large dependencies (critical path blocker)
- React Query included but not heavily used
- No service worker or offline support
- No dynamic imports for large components

### Current Optimizations Already Implemented
✅ **Memoization in GameRoom** (useMemo on gameData)
✅ **Legal moves caching** in CheckersBoard (500-2000x faster)
✅ **Performance monitoring system** (performanceMonitor.ts)
✅ **Game state cache** (gameStateCache.ts - LRU with localStorage)
✅ **Connection pooling** (min/max connections)

### Missing Optimizations
❌ No code splitting/lazy loading
❌ No Service Worker for offline support
❌ No image optimization via Next.js Image component
❌ No bundle analysis configured
❌ All routes fetch in critical path (Wagmi/Viem loaded immediately)

### Library Usage
**Dynamic Imports**: None detected
**Image Optimization**: Using `next/image` but only in metadata functions
**Service Workers**: None implemented

---

## BACKEND ANALYSIS

### Server Architecture
**File**: `/apps/backend/src/index.ts`

- **Framework**: Express + Socket.IO
- **Port**: 3001 (configurable)
- **Database**: PostgreSQL (Drizzle ORM)
- **Connection Pooling**: 50 max connections, 120s idle timeout

### Socket.IO Optimizations (Already Implemented)
```javascript
✅ Per-message compression (85% bandwidth reduction)
✅ Message batching (threshold: 1024 bytes)
✅ Max payload: 1MB
✅ Ping/pong keepalive (25s interval, 60s timeout)
✅ Transport fallback: WebSocket → Polling
```

### Database Schema & Indexes
**File**: `/apps/backend/src/db/schema.ts`

**Tables**:
1. **users** - Player profiles
   - Index on: wallet_address
   - No index on: farcaster_id (should add for lookups)

2. **games** - Game instances
   - **6 indexes implemented**:
     - player1_id, player2_id
     - status (heavily filtered)
     - created_at (for sorting)
     - game_mode (for filtering)
     - Composite: (status, created_at)
     - Composite: (game_mode, status, created_at) ← Good for active games queries

3. **moves** - Move history
   - Composite index: (game_id, move_sequence)

4. **transactions** - Payment records
   - Index on: user_id

5. **leaderboard** - Cached rankings
   - No compound queries

### Current Caching Implementation
**File**: `/apps/backend/src/utils/auth-cache.ts`

```javascript
✅ In-memory auth cache (5-min TTL)
✅ Multiple key lookups (farcaster_id + wallet_address)
✅ LRU eviction (max 10,000 entries)
✅ Cache invalidation support
✅ Stats tracking for monitoring
```

**Issue**: Only authentication caching - no query-level caching

### Database Queries (Opportunities for Caching)
Frequently executed queries:
1. `SELECT * FROM games WHERE id = ?` (per move, status checks)
2. `SELECT * FROM users WHERE wallet_address = ?` (auth, matchmaking)
3. `SELECT * FROM games WHERE status = 'waiting'` (matchmaking queue)
4. `SELECT * FROM moves WHERE game_id = ? ORDER BY move_sequence DESC LIMIT 1` (last move)
5. Dashboard queries: `SELECT * FROM games WHERE player1_id = ? OR player2_id = ?` (active games)

**Current Approach**: Retry logic + timeouts (withTimeoutAndRetry), but no Redis/caching

### Services
1. **GameService** (1,258 lines)
   - Game engine management with LRU cache
   - Move validation
   - Game creation/joining
   - Status updates
   - Memory management: Cleans up idle engines every 5 minutes

2. **MatchmakingService** (387 lines)
   - Queue-based matching
   - Stake tolerance: ±10%
   - Matching interval: 2 seconds
   - Uses in-memory Map for queues

3. **AIService** - AI opponent for practice games

4. **SignatureService** - Signature verification

### Connection Monitoring
✅ Database health checks every 30 seconds
✅ Automatic reconnection with exponential backoff
✅ Connection state tracking
✅ Graceful shutdown handling
✅ Unhandled exception logging (non-fatal)

### Missing Optimizations
❌ No Redis integration for distributed caching
❌ Matchmaking queue only in-memory (not scalable across instances)
❌ No query result caching for expensive operations
❌ Game engine cache is per-instance (not shared)

---

## SHARED PACKAGES

### game-engine
- Game rule validation
- Move calculation and legal move detection
- Already optimized with early pruning and depth limits

### shared-types
- TypeScript interfaces for type safety across frontend/backend

---

## PERFORMANCE OPTIMIZATION ROADMAP

### Completed (Already Implemented)
1. ✅ **React Memoization** - Reduced re-renders 90-95%
2. ✅ **Move Caching** - 500-2000x faster legal move lookup
3. ✅ **Socket.IO Compression** - 80-90% bandwidth reduction
4. ✅ **Logging Optimization** - 90% reduction in log volume
5. ✅ **Engine Cleanup** - LRU cache with auto-cleanup
6. ✅ **DB Connection Pooling** - 50 concurrent connections
7. ✅ **Game State Cache** - localStorage-backed LRU cache
8. ✅ **Auth Cache** - 5-min TTL in-memory cache

### HIGH PRIORITY (Recommended Next)

#### 1. Code Splitting & Lazy Loading
**Target Files**: 
- GameRoom.tsx (1,176 lines)
- Dashboard.tsx (707 lines)
- Lobby.tsx (611 lines)

**Implementation**:
```typescript
// Load heavy components on route change, not at app start
const GameRoom = dynamic(() => import('@/components/GameRoom'), {
  loading: () => <LoadingSpinner />,
  ssr: false
});
```

**Expected Impact**: 
- Initial bundle: 50-70% smaller
- TTI: 2-5 seconds faster
- FCP: Visible improvements

#### 2. Redis Caching Layer
**Queries to Cache**:
1. Active games list (60s TTL)
2. User stats (5min TTL)
3. Leaderboard top 100 (30s TTL)
4. Game details (10s TTL - short due to frequent updates)

**Implementation** (Pseudo-code):
```typescript
// Cache active games query
const activeGames = await redis.get('active_games:competitive');
if (!activeGames) {
  const games = await db.select().from(games)
    .where(eq(games.game_mode, 'competitive'));
  await redis.setex('active_games:competitive', 60, JSON.stringify(games));
}
```

**Expected Impact**:
- Reduce DB queries by 40-60%
- Matchmaking response time: < 50ms
- Scalability: Support 10x concurrent users

#### 3. Service Worker Implementation
**Features**:
- Cache static assets (scripts, CSS, icons)
- Offline game state preservation
- Background sync for moves

**Expected Impact**:
- Repeat visits: 80% faster
- Offline resilience: Critical for mobile users
- Network reliability: Handle intermittent connectivity

#### 4. Virtual Scrolling (Game History)
**Target**: Dashboard/History lists with 1000+ games

**Library**: `react-window` or `tanstack/react-virtual`

**Expected Impact**:
- Large lists: 30fps → 60fps
- Memory usage: 90% reduction for large datasets

#### 5. Image Optimization
**Current Issues**:
- Logo, profile pictures, OG images not optimized
- No responsive image serving

**Implementation**:
```typescript
<Image
  src={pfpUrl}
  alt="Profile"
  width={64}
  height={64}
  priority={false}  // Lazy load
  quality={75}      // Optimize JPEGs
/>
```

**Expected Impact**:
- Image payload: 50-70% smaller
- LCP improvement: 500ms faster on 4G

### MEDIUM PRIORITY

#### 6. Bundle Analysis
**Tools**: `@next/bundle-analyzer`

```typescript
// next.config.js
const withBundleAnalyzer = require('@next/bundle-analyzer')({
  enabled: process.env.ANALYZE === 'true',
})
```

**Expected Findings**:
- Wagmi/Viem: Likely 300-400KB
- @radix-ui: 150-200KB
- tailwindcss: 50-100KB

#### 7. Lazy Load Wagmi/Viem
**Strategy**: Dynamic import within Provider

```typescript
const WagmiProvider = dynamic(() => import('wagmi').then(m => m.WagmiProvider), {
  ssr: false,
});
```

#### 8. API Route Caching
**Endpoints to Cache**:
- `/api/games?status=waiting` (60s)
- `/api/leaderboard` (300s)
- `/api/user/:id/stats` (300s)

### LOW PRIORITY

#### 9. HTTP/2 Server Push
**Files**: Critical CSS, main bundle

#### 10. CDN for Static Assets
**Assets**: Images, audio, manifests

---

## TESTING & VALIDATION CHECKLIST

To validate optimizations:

1. **Bundle Analysis**
   ```bash
   ANALYZE=true npm run build
   # Check main bundle size
   ```

2. **Performance Metrics** (Already in place)
   ```javascript
   window.__perfMonitor__.logReport()
   window.__perfMonitor__.getStats()
   ```

3. **Lighthouse**
   - Target: >90 on Performance, Accessibility, Best Practices

4. **Load Testing**
   - 100+ concurrent games
   - Monitor latency, CPU, memory

5. **Network Throttling**
   - Test on 3G/4G speeds
   - Verify compression effectiveness

6. **Memory Profiling**
   - Chrome DevTools Memory tab
   - Check for leaks in long-running games

---

## QUICK WINS (Implement First)

1. **Add `@next/bundle-analyzer`** - 5 minutes
   - See where bytes are going
   
2. **Enable Image optimization** - 10 minutes
   - Wrap Image components with Next.js Image
   - Add quality optimization
   
3. **Lazy load GameRoom** - 15 minutes
   - Move to dynamic import
   - Add loading state
   
4. **Add Redis to backend** - 2-3 hours
   - Cache active games list
   - Cache user stats
   - 40%+ DB query reduction

5. **Create Service Worker** - 4-5 hours
   - Cache static assets
   - Offline fallback
   - Significant repeat-visit speedup

---

## CURRENT PERFORMANCE METRICS (From PERFORMANCE_OPTIMIZATIONS.md)

### Frontend
- Move Latency: < 100ms ✅
- Render Time: < 16ms (60 FPS) ✅
- Legal Move Computation: 500-2000x faster (cached) ✅
- Component Re-renders: 90-95% reduction ✅

### Backend
- Network Bandwidth: 80-90% reduction (compression) ✅
- Logging Overhead: 90% reduction ✅
- Memory: Stable (LRU cleanup) ✅

### Gaps
- Code splitting: Not implemented
- Service worker: Not implemented
- Redis caching: Not implemented
- Virtual scrolling: Not implemented
- Image optimization: Minimal

---

## DEPENDENCY ANALYSIS

### Frontend Bundle Bloat
```
wagmi@2.5.7          ~300-400KB  [CAN BE LAZY LOADED]
viem@2.7.6           ~200-300KB  [CAN BE LAZY LOADED]
@radix-ui/*          ~150-200KB  [Needed, minimize]
socket.io-client     ~80-100KB   [Needed]
tailwindcss          ~50-100KB   [Purged well]
zustand              ~5KB        [Minimal]
```

### Backend Dependencies
```
express              ~50KB       [Minimal]
socket.io            ~100KB      [Needed]
drizzle-orm          ~200KB      [Minimal for runtime]
postgres             ~50KB       [Needed]
ethers               ~500KB      [Optional for backend]
```

---

## RECOMMENDATIONS SUMMARY

### Immediate (This Sprint)
1. Add bundle analyzer
2. Lazy load large components (GameRoom, Dashboard)
3. Optimize image serving
4. Basic Service Worker

### Next Sprint
1. Redis integration for caching
2. Virtual scrolling for large lists
3. Further code splitting

### Future Optimizations
1. Server-side rendering for lobby pages
2. CDN integration
3. Micro-frontend architecture for game components

