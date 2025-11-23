# AI Move Retraction and Thinking Loop Fix

## Problem Description

In practice mode (free play against AI), when the player makes a move:
1. AI quickly attempts to make a move (piece moves on screen)
2. The move is immediately retracted (piece returns to original position)
3. AI gets stuck in a "thinking loop" and never completes the move

## Root Cause

The issue was caused by **unstable useEffect dependencies in GameRoom component**:

### Primary Issue: `applyGameSnapshot` in Dependencies

The main useEffect that sets up socket event listeners had `applyGameSnapshot` in its dependency array:

```typescript
}, [isConnected, gameId, applyGameSnapshot]); // ❌ applyGameSnapshot causes re-runs
```

**Why this caused the problem:**

1. `applyGameSnapshot` is defined with `useCallback` and depends on `moveSequence`
2. Every time a move is made, `moveSequence` increments
3. This causes `applyGameSnapshot` to be recreated
4. Which triggers the useEffect to re-run
5. **Event listeners are removed and re-added mid-AI-move**
6. The AI's "move_made" event is either:
   - Lost during listener re-registration
   - Processed by a stale handler with old state
   - Causes race condition with board state updates

### The Sequence of Events (Before Fix)

```
Player makes move
  → Backend emits "move_made" (player)
  → Frontend receives it, increments moveSequence
  → applyGameSnapshot recreates (depends on moveSequence)
  → useEffect re-runs (depends on applyGameSnapshot)
  → Event listeners removed 🔴
  → Event listeners re-added
  → Backend triggers AI move
  → AI computes move (300-900ms)
  → Backend emits "move_made" (AI)
  → Frontend might miss it or process with stale state 🔴
  → Board shows AI piece moving then retracting
  → AI stuck in thinking loop (activeAIMoves map not cleared)
```

## Solution Applied

### 1. Remove `applyGameSnapshot` from Dependencies

Use a ref pattern to access the latest `applyGameSnapshot` without including it in dependencies:

```typescript
// Store applyGameSnapshot in a ref
const applyGameSnapshotRef = useRef<(snapshot: GameWithPlayers) => void>();

// Update ref when callback changes
useEffect(() => {
  applyGameSnapshotRef.current = applyGameSnapshot;
}, [applyGameSnapshot]);

// In mergeWithSnapshot, use the ref
const mergeWithSnapshot = (incoming: Game) => {
  // ... merge logic ...
  applyGameSnapshotRef.current?.(snapshot); // ✅ Use ref instead of direct call
};
```

### 2. Stable Event Listener Setup

Now the main useEffect only depends on `isConnected` and `gameId`:

```typescript
}, [isConnected, gameId]); // ✅ Stable dependencies
```

This ensures:
- Event listeners are only set up/torn down when connection state changes
- No re-runs during normal gameplay
- AI "move_made" events are always received by the same handler
- No race conditions with board state updates

### 3. Added Debug Logging

Added logging to track move events:

```typescript
const handleMoveMade = (moveData: MoveData) => {
  console.log(`🎯 Move made by ${moveData.player_color}:`, moveData.move);
  // ... rest of handler
};
```

This helps verify that both player and AI moves are being received correctly.

## Files Modified

**apps/frontend/src/components/GameRoom.tsx**
- Added `applyGameSnapshotRef` to store callback reference
- Updated `mergeWithSnapshot` to use ref instead of direct call
- Removed `applyGameSnapshot` from useEffect dependencies
- Added debug logging to `handleMoveMade`

## Benefits

1. **Stable Event Handlers** - No mid-game listener re-registration
2. **Reliable AI Moves** - AI "move_made" events are never missed
3. **No Race Conditions** - Board state updates happen in correct order
4. **Better Performance** - Fewer unnecessary effect re-runs
5. **Easier Debugging** - Console logs show exact move sequence

## Testing Recommendations

1. **Practice Mode Gameplay**
   - Start a practice game against AI
   - Make several moves in succession
   - Verify AI responds correctly without retraction
   - Check console logs show both player and AI moves

2. **Move Sequence Verification**
   - Console should show alternating player/AI moves
   - No "thinking loop" messages in backend logs
   - Board state should update smoothly

3. **Connection Stability**
   - Play through a full game
   - Verify no event listener re-registration during gameplay
   - Check that join/leave messages only appear on actual navigation

## Related Issues

This fix complements the earlier socket reconnection fix:
- **Socket Reconnection Fix**: Prevented `socket` object changes from triggering re-runs
- **AI Move Fix**: Prevents `applyGameSnapshot` changes from triggering re-runs

Together, these ensure the main game event listener useEffect is completely stable during gameplay.

## Backward Compatibility

✅ No breaking changes - Internal implementation improvement only
