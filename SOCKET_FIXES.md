# Socket.IO Memory Leak and CORS Fixes

## Overview

This document describes the comprehensive fixes applied to resolve CORS policy violations, socket memory leaks, and implement resilient reconnection logic for production-grade reliability.

## Issues Fixed

### 1. CORS Policy Violations
**Problem**: The production frontend at `https://onchain-checkers.vercel.app` was receiving CORS errors when attempting to connect to the backend Socket.IO server.

**Root Cause**: 
- Hardcoded CORS origins in Socket.IO configuration
- Lack of environment variable support for production deployment
- Basic origin validation without flexible patterns

**Solution**:
- Implemented callback-based CORS origin validation in `apps/backend/src/index.ts`
- Added `CORS_ORIGIN` environment variable support (comma-separated list)
- Implemented wildcard subdomain support (e.g., `*.vercel.app`)
- Added proper error logging for CORS violations
- Gracefully allow requests with no origin (mobile apps, Postman)

**Configuration**:
```env
# Single origin
CORS_ORIGIN=https://onchain-checkers.vercel.app

# Multiple origins
CORS_ORIGIN=https://onchain-checkers.vercel.app,https://localhost:3000

# Wildcard subdomains
CORS_ORIGIN=https://*.vercel.app
```

### 2. Socket Memory Leaks
**Problem**: The frontend was creating multiple event listeners that were never cleaned up, causing:
- Increasing memory consumption
- Multiple listeners firing for single events
- Potential reference cycles preventing garbage collection

**Root Cause**:
- Module-level socket variable persisting across component lifecycles
- Event listeners added but never removed in cleanup
- No centralized listener tracking mechanism

**Solution**:
- Created new `SocketManager` class in `apps/frontend/src/lib/socketManager.ts`
  - Singleton pattern for centralized socket management
  - Automatic event listener cleanup via Set tracking
  - Proper resource disposal in cleanup methods
  - State snapshot mechanism to prevent stale closures

- Updated `socket.ts` to delegate to SocketManager
- Enhanced `useSocket` hook with proper cleanup

**Key Features**:
- Automatic unsubscribe functions for all listeners
- Reference counting for listener cleanup
- No memory leaks from closures
- Proper cleanup on disconnect

### 3. Resilient Reconnection
**Problem**: Socket immediately disconnected after connecting with `transport close` reason, then continuously retried without proper backoff.

**Root Cause**:
- Linear or rapid reconnection attempts
- No jitter in retry delays (thundering herd problem)
- Lack of exponential backoff strategy

**Solution**:
- Implemented exponential backoff with jitter in `SocketManager`:
  - Initial delay: 500ms
  - Maximum delay: 30 seconds
  - Jitter: ±30% randomization to prevent synchronized retries
  - Maximum 15 reconnection attempts
  - Auto-increment attempt counter

**Reconnection Timeline**:
```
Attempt 1: 500ms ± 150ms (350-650ms)
Attempt 2: 1s ± 300ms (700ms-1.3s)
Attempt 3: 2s ± 600ms (1.4s-2.6s)
Attempt 4: 4s ± 1.2s (2.8s-5.2s)
Attempt 5: 8s ± 2.4s (5.6s-10.4s)
...
Attempt 15+: 30s ± 9s (21s-39s, capped)
```

### 4. Enhanced Error Handling and Logging
- Added comprehensive error categorization in client
- Backend error handler for socket-level errors
- Connection error logging with detailed context
- Status logging for debugging connection issues

## Files Modified

### Backend Changes
1. **apps/backend/src/index.ts**
   - Implemented callback-based CORS validation
   - Added origin pattern matching with wildcards
   - Enhanced logging for CORS configuration
   - Proper error messages for CORS violations

2. **apps/backend/src/sockets/index.ts**
   - Added socket error event handler
   - Implemented proper resource cleanup in disconnect handler
   - Manual room cleanup (avoiding private `leaveAll()` method)
   - Removed all event listeners on disconnect

### Frontend Changes
1. **apps/frontend/src/lib/socketManager.ts** (NEW)
   - Singleton SocketManager class
   - Exponential backoff reconnection strategy
   - Event listener tracking and cleanup
   - State management with listener subscriptions
   - Connection timeout handling
   - Error tracking and reporting

2. **apps/frontend/src/lib/socket.ts**
   - Refactored to use SocketManager
   - Removed module-level socket state
   - Cleaner API for socket operations
   - Better type safety

3. **apps/frontend/src/lib/useSocket.ts**
   - Async initialization with proper error handling
   - Automatic manager state subscription
   - Proper cleanup with useRef
   - Error state tracking and exposure
   - Mounted check to prevent state updates on unmounted components

4. **apps/frontend/src/lib/SocketProvider.tsx**
   - Enhanced error logging
   - Status visibility for debugging

5. **.env.example**
   - Added CORS_ORIGIN configuration documentation
   - Examples for single, multiple, and wildcard origins

## Performance Improvements

### Memory
- Eliminated listener accumulation through proper cleanup
- Automatic garbage collection of stale listeners
- No circular references or closure leaks
- Set-based tracking prevents duplicate cleanup

### Network
- Exponential backoff prevents server overload during outages
- Jitter prevents synchronized reconnection storms
- Maximum 15 retries with 30-second cap
- Early timeout detection (10 seconds)

### Reliability
- Graceful error recovery
- Automatic reconnection without user intervention
- Connection state transparency for UI
- Detailed error messages for debugging

## Testing the Fixes

### CORS Configuration
1. Verify environment variable: `echo $CORS_ORIGIN`
2. Check backend logs for "CORS Configuration" message
3. Test cross-origin requests in browser DevTools Console
4. Verify no CORS errors in Network tab

### Memory Leaks
1. Open Chrome DevTools → Memory tab
2. Take heap snapshot before connecting
3. Connect socket and perform operations
4. Take another snapshot
5. Disconnect socket
6. Force garbage collection (Ctrl+Shift+Del)
7. Verify memory returns to baseline

### Reconnection
1. Monitor console for reconnection messages
2. Kill backend server while connected
3. Observe exponential backoff in logs
4. Verify no rapid reconnection spam
5. Restart backend and verify automatic reconnection
6. Check jitter is working (logs should show varying delays)

## Configuration Requirements

### Backend (.env)
```env
NODE_ENV=production
PORT=3001
CORS_ORIGIN=https://onchain-checkers.vercel.app
DATABASE_URL=postgresql://...
```

### Frontend (.env.local or Vercel)
```env
NEXT_PUBLIC_SOCKET_URL=https://your-backend.railway.app
```

## Migration Guide

No breaking changes for existing code. The changes are internal implementation improvements.

### For New Code
```typescript
import { useSocket } from '@/lib/useSocket';

export function MyComponent() {
  const { socket, isConnected, error } = useSocket({
    farcaster_id: 'user123',
    wallet_address: '0x...',
  });

  if (error) {
    console.error('Socket error:', error.message);
  }

  return (
    <div>
      Status: {isConnected ? 'Connected' : 'Disconnected'}
    </div>
  );
}
```

## Monitoring

### Logs to Watch
- "✅ Socket connected" - successful connection
- "❌ Socket disconnected" - connection lost
- "Reconnecting in Xms" - active reconnection
- "CORS Configuration" - startup verification
- "CORS blocked request" - rejected origin

### Metrics to Track
- Connection success rate
- Reconnection success rate
- Time to reconnect
- Error frequency and types
- Memory usage over time

## Future Improvements

1. **Circuit Breaker Pattern**: Stop reconnecting after multiple failures
2. **Connection Pooling**: Multiple socket instances for redundancy
3. **Health Checks**: Periodic ping to detect stale connections
4. **Metrics Export**: Prometheus/Grafana integration
5. **Graceful Degradation**: Fallback UI when socket unavailable
6. **Offline Queue**: Cache events during disconnection

## References

- Socket.IO CORS Documentation: https://socket.io/docs/v4/handling-cors/
- Exponential Backoff: https://en.wikipedia.org/wiki/Exponential_backoff
- Memory Leaks in JavaScript: https://developer.mozilla.org/en-US/docs/Web/JavaScript/Memory_Management
