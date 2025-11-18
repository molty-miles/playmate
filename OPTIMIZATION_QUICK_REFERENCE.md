# Quick Reference Guide

## Current State vs Optimization Readiness

| Category | Status | Key Finding | File Location |
|----------|--------|-------------|----------------|
| **Routing** | ✅ App Router | Client-heavy, all views use "use client" | `/apps/frontend/src/app/page.tsx` |
| **Memoization** | ✅ Implemented | GameRoom uses useMemo for expensive computations | `/apps/frontend/src/components/GameRoom.tsx` L656 |
| **Move Caching** | ✅ Implemented | CheckersBoard caches legal moves (500-2000x faster) | `/apps/frontend/src/components/CheckersBoard.tsx` L51 |
| **Game State Cache** | ✅ Implemented | LRU localStorage cache for game state | `/apps/frontend/src/lib/gameStateCache.ts` |
| **Performance Monitor** | ✅ Implemented | Web Vitals + custom metrics tracking | `/apps/frontend/src/lib/performanceMonitor.ts` |
| **Socket Compression** | ✅ Implemented | 85% bandwidth reduction on board state | `/apps/backend/src/index.ts` L48-60 |
| **DB Indexing** | ✅ Good | 6 indexes on games table, composite indexes present | `/apps/backend/src/db/schema.ts` L89-97 |
| **Auth Cache** | ✅ Implemented | 5-min TTL in-memory cache for socket auth | `/apps/backend/src/utils/auth-cache.ts` |
| **Connection Pooling** | ✅ Implemented | 50 max connections, 120s idle timeout | `/apps/backend/src/db/index.ts` L20-53 |
| **Game Engine Cache** | ✅ Implemented | LRU cache with 10-min idle cleanup | `/apps/backend/src/services/GameService.ts` L56-157 |
| **Code Splitting** | ❌ Missing | No lazy loading - Wagmi/Viem loaded at startup | `/apps/frontend/src/app/layout.tsx` |
| **Service Worker** | ❌ Missing | No offline support or asset caching | - |
| **Redis Caching** | ❌ Missing | No distributed caching layer | - |
| **Virtual Scrolling** | ❌ Missing | Large lists will struggle with performance | - |
| **Image Optimization** | ⚠️ Partial | Next.js Image used in metadata only | `/apps/frontend/src/app/page.tsx` |
| **Bundle Analysis** | ❌ Missing | No analysis tool configured | - |

## Component Sizing & Splitting Candidates

| Component | Size | Priority | Reason |
|-----------|------|----------|--------|
| GameRoom.tsx | 1,176 lines | 🔴 HIGH | Largest component, pure client-side, only loaded on game start |
| Dashboard.tsx | 707 lines | 🟡 MEDIUM | Large stats component, can be split into smaller components |
| Lobby.tsx | 611 lines | 🟡 MEDIUM | Game creation UI, loaded on initial page |
| ActiveGames.tsx | 512 lines | 🟡 MEDIUM | Games list, can use virtual scrolling |
| CheckersBoard.tsx | 298 lines | 🟢 LOW | Already optimized with caching |

## Database Query Opportunities

| Query Type | Frequency | Current | Cacheable | TTL |
|-----------|-----------|---------|-----------|-----|
| Games by status | High | Direct query | Yes | 60s |
| Active games list | High | Matching queue | Yes | 60s |
| User stats | Medium | Dashboard queries | Yes | 300s |
| Game details | Very High | Per-move checks | Yes (short) | 10s |
| Leaderboard top 100 | Low | Computed | Yes | 300s |

## Dependency Size Estimates

| Package | Estimated Size | Impact | Strategy |
|---------|---|--------|----------|
| wagmi | 300-400KB | HIGH | Lazy load, only needed for wallet connection |
| viem | 200-300KB | HIGH | Lazy load, can load after initial render |
| @radix-ui/* | 150-200KB | MEDIUM | Already minimal, tree-shake unused components |
| socket.io-client | 80-100KB | LOW | Critical path, needed at startup |
| tailwindcss | 50-100KB | LOW | Well purged, minimal |

## Performance Metrics Summary

### Current Achievments
- ✅ Move Latency: < 100ms (excellent)
- ✅ Render Performance: 60 FPS (smooth)
- ✅ Memory: Stable (LRU cleanup works)
- ✅ Bandwidth: 80-90% reduction (compression)
- ✅ Re-renders: 90-95% reduction (memoization)

### Current Gaps
- ❌ Initial Load Time: No code splitting
- ❌ Offline Support: No Service Worker
- ❌ Database Load: No Redis caching
- ❌ List Performance: No virtual scrolling
- ❌ Image Size: No optimization

## Implementation Timeline Estimate

| Feature | Effort | Complexity | Impact | Effort Hours |
|---------|--------|-----------|--------|--------|
| Bundle Analyzer | 0.25h | Trivial | Discovery | 0.25 |
| Image Optimization | 1h | Easy | 50% smaller images | 1 |
| Lazy Load GameRoom | 0.5h | Easy | 60% initial bundle | 0.5 |
| Service Worker | 4h | Medium | 80% faster repeats | 4 |
| Redis Caching | 3h | Medium | 40-60% fewer queries | 3 |
| Virtual Scrolling | 3h | Medium | 60 FPS on large lists | 3 |
| Lazy Load Wagmi | 1h | Easy | 20% less JS | 1 |
| **Total (Recommended)** | - | - | **~2x faster** | **~12.5 hours** |

## Code Locations Reference

### Frontend Key Files
- Configuration: `/apps/frontend/next.config.js`
- Main App: `/apps/frontend/src/app/page.tsx` (1,444 lines)
- Providers: `/apps/frontend/src/app/providers.tsx`
- Performance Monitor: `/apps/frontend/src/lib/performanceMonitor.ts`
- Game Cache: `/apps/frontend/src/lib/gameStateCache.ts`
- Theme: `/apps/frontend/src/lib/ThemeContext.tsx`

### Backend Key Files
- Server Setup: `/apps/backend/src/index.ts` (230 lines)
- Database: `/apps/backend/src/db/index.ts` (150 lines)
- Schema: `/apps/backend/src/db/schema.ts` (150 lines)
- GameService: `/apps/backend/src/services/GameService.ts` (1,258 lines)
- MatchmakingService: `/apps/backend/src/services/MatchmakingService.ts` (387 lines)
- Auth Cache: `/apps/backend/src/utils/auth-cache.ts` (120 lines)
- Socket Setup: `/apps/backend/src/sockets/index.ts`

## Performance Targets

| Metric | Current | Target | Tool |
|--------|---------|--------|------|
| Largest Contentful Paint (LCP) | Unknown | < 2.5s | Lighthouse |
| First Input Delay (FID) | Unknown | < 100ms | Web Vitals |
| Cumulative Layout Shift (CLS) | Unknown | < 0.1 | Web Vitals |
| Time to Interactive (TTI) | Unknown | < 3.5s | Lighthouse |
| Bundle Size (JS) | Unknown | < 250KB | Bundle Analyzer |
| Database Query Time | < 100ms | < 50ms | Custom monitoring |
| Move Processing | < 100ms ✅ | < 100ms | performanceMonitor.ts |

