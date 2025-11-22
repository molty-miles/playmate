# Socket Connection Initialization Fix

## Problem Description

The application was experiencing socket connection issues during gameplay with the following symptoms:
- Socket connects successfully
- Immediately disconnects with "transport close" reason
- Reconnects successfully but the cycle repeats
- This creates instability and potential data loss during gameplay

### Log Evidence
```
🔌 Socket connection initiated for wallet: 0xc30e5102B9C2F05D18aCcfB00Edc52191AF444A5
✅ Socket connected: -6zfF7Af4tBBlwB1AAAF
❌ Socket disconnected: transport close
Reconnecting in 506ms (attempt 1/15)
✅ Socket connected: DZBobVPyXoseyM8pAAAH
```

## Root Cause

The issue was caused by **socket object reference instability in React useEffect dependencies**. Multiple components were including `socket` in their useEffect dependency arrays, which caused the following problematic cycle:

1. Socket connects successfully
2. Component's useEffect runs and sets up event listeners
3. Socket reconnects (for any reason - network blip, backend restart, etc.)
4. Socket object reference changes in state
5. **useEffect cleanup runs** - removes listeners and emits "leave_game"
6. **useEffect runs again** - tries to set up listeners on potentially disconnecting socket
7. This premature cleanup causes "transport close" error
8. Cycle repeats

### Affected Components

The following components had `socket` in their useEffect dependencies:
- `GameRoom.tsx` - Main gameplay component (most critical)
- `Lobby.tsx` - Game creation and matchmaking
- `ChessLobby.tsx` - Chess game lobby
- `ActiveGames.tsx` - Active games list
- `Dashboard.tsx` - User statistics dashboard

## Solution Applied

### Pattern: Socket Reference Stabilization

Instead of depending on the `socket` object directly, we now:

1. **Store socket in a ref** - Prevents unnecessary re-renders
2. **Update ref when socket changes** - Keeps ref current
3. **Depend only on `isConnected`** - React to connection state, not object reference
4. **Use ref in event handlers** - Access current socket without dependency issues

### Code Changes

#### Before (Problematic Pattern)
```typescript
useEffect(() => {
  if (!socket || !isConnected) return;
  
  socket.emit("join_game", { game_id: gameId });
  
  // ... event handlers ...
  
  socket.on("event", handler);
  
  return () => {
    socket.emit("leave_game", { game_id: gameId });
    socket.off("event", handler);
  };
}, [socket, isConnected, gameId]); // ❌ socket in dependencies
```

#### After (Fixed Pattern)
```typescript
const socketRef = useRef(socket);

// Update ref when socket changes
useEffect(() => {
  socketRef.current = socket;
}, [socket]);

useEffect(() => {
  const currentSocket = socketRef.current;
  if (!currentSocket || !isConnected) return;
  
  currentSocket.emit("join_game", { game_id: gameId });
  
  // ... event handlers ...
  
  currentSocket.on("event", handler);
  
  return () => {
    if (currentSocket.connected) {
      currentSocket.emit("leave_game", { game_id: gameId });
    }
    currentSocket.off("event", handler);
  };
}, [isConnected, gameId]); // ✅ socket removed from dependencies
```

### Additional Improvements in GameRoom

For the critical `GameRoom` component, we added extra safeguards:

1. **Join tracking** - Only emit "join_game" once per connection session
2. **Connection check** - Only emit "leave_game" if actually connected
3. **Better logging** - Added emoji indicators for join/leave events

```typescript
const hasJoinedGameRef = useRef(false);

// Only emit join_game once per connection session
if (!hasJoinedGameRef.current) {
  console.log(`🎮 Joining game: ${gameId}`);
  currentSocket.emit("join_game", { game_id: gameId });
  hasJoinedGameRef.current = true;
}

// In cleanup
return () => {
  if (hasJoinedGameRef.current && currentSocket.connected) {
    console.log(`🚪 Leaving game: ${gameId}`);
    currentSocket.emit("leave_game", { game_id: gameId });
  }
  // ... cleanup listeners ...
  hasJoinedGameRef.current = false;
};
```

## Files Modified

1. **apps/frontend/src/components/GameRoom.tsx**
   - Added `socketRef` and `hasJoinedGameRef`
   - Removed `socket` from main useEffect dependencies
   - Added join tracking to prevent duplicate emissions
   - Added connection check before emitting leave_game

2. **apps/frontend/src/components/Lobby.tsx**
   - Added `socketRef`
   - Removed `socket` from useEffect dependencies
   - Updated event listener setup to use `currentSocket`

3. **apps/frontend/src/components/ChessLobby.tsx**
   - Added `socketRef`
   - Removed `socket` from useEffect dependencies
   - Updated event listener setup to use `currentSocket`

4. **apps/frontend/src/components/ActiveGames.tsx**
   - Added `socketRef`
   - Removed `socket` from useEffect dependencies
   - Updated event listener setup to use `currentSocket`

5. **apps/frontend/src/components/Dashboard.tsx**
   - Added `socketRef`
   - Removed `socket` from useEffect dependencies
   - Updated event listener setup to use `currentSocket`

## Benefits

1. **Stable Connections** - Socket no longer disconnects prematurely during reconnection
2. **No Memory Leaks** - Proper cleanup still occurs, just at the right time
3. **Better Performance** - Fewer unnecessary effect re-runs
4. **Improved Reliability** - Join/leave game events are properly tracked
5. **Consistent Pattern** - All components now follow the same best practice

## Testing Recommendations

1. **Connection Stability**
   - Start a game and monitor console for connection messages
   - Verify no "transport close" errors during normal gameplay
   - Check that join/leave messages appear only when appropriate

2. **Reconnection Handling**
   - Simulate network interruption during gameplay
   - Verify socket reconnects without triggering leave_game
   - Confirm game state remains consistent after reconnection

3. **Component Lifecycle**
   - Navigate between different game screens
   - Verify proper cleanup when leaving games
   - Check no duplicate event listeners accumulate

4. **Multi-tab Behavior**
   - Open game in multiple tabs
   - Verify each tab maintains its own stable connection
   - Check no interference between tabs

## Related Documentation

- Original socket fixes: `SOCKET_FIXES.md`
- Socket manager implementation: `apps/frontend/src/lib/socketManager.ts`
- Socket hook: `apps/frontend/src/lib/useSocket.ts`

## Backward Compatibility

✅ **No breaking changes** - This is an internal implementation fix that doesn't affect:
- API contracts
- Event names or payloads
- Component props or interfaces
- User-facing behavior (except improved stability)

## Migration Notes

For developers adding new components that use sockets:

1. ✅ **DO** use `useExistingSocket()` hook
2. ✅ **DO** store socket in a ref: `const socketRef = useRef(socket)`
3. ✅ **DO** update ref when socket changes
4. ✅ **DO** depend on `isConnected` instead of `socket`
5. ✅ **DO** use `currentSocket` from ref in event handlers
6. ❌ **DON'T** include `socket` in useEffect dependencies
7. ❌ **DON'T** emit events in cleanup without checking connection state

## Future Improvements

1. Create a custom hook `useSocketEvents()` that encapsulates this pattern
2. Add TypeScript lint rule to warn about socket in dependencies
3. Add integration tests for reconnection scenarios
4. Consider implementing connection state machine for better visibility
