# feat: Add replay button with instant rematch functionality

## Summary
Adds a replay button feature that enables players to quickly start a new match with the same game settings, eliminating the need to manually recreate games through the lobby. This PR also includes critical bug fixes for CORS reconnection loops and AI stuck states.

## Features Added

### 🔄 Replay Button
- **Desktop**: Full "Replay" button with icon and text in the control panel
- **Mobile**: Compact icon-only button beside the turn indicator at the top
- **Game Completion Modal**: Replay option alongside "Return to Lobby"

### 🎮 Game Mode Support

**Practice Mode (FREE_PLAY)**
- Instantly restarts with the same rule type and AI difficulty
- Zero stake (free to play)
- Creates new game seamlessly

**Competitive Mode**
- Creates new game with identical rule type and stake
- **Stake is still withdrawn from wallet** (same cost per replay)
- Supports both auto-matchmaking and invite-only modes
- Auto-navigates to new game after creation

### 📱 Mobile UI Improvements
- Reorganized control buttons into two rows for better spacing
- **Row 1**: Pause/Resume + Exit buttons
- **Row 2**: Draw offer buttons (competitive mode only)
- Reduced button padding from `py-4` to `py-3` for better fit
- Shortened button labels:
  - "Exit Match" → "Exit"
  - "Offer Draw" → "Draw"

## Bug Fixes

### 🔴 **CRITICAL: CORS Reconnection Loop (Production)**
- **Issue**: Infinite reconnection loop in production with CORS errors blocking all requests
- **Root Cause**: Backend only allowed `http://localhost:3000`, blocking production domain
- **Solution**: Support multiple origins via comma-separated `CORS_ORIGIN` environment variable
- **Impact**: Fixes all socket disconnection issues in production
- **Files**: `apps/backend/src/index.ts`
- **Action Required**: Set `CORS_ORIGIN` in Railway (see deployment instructions below)

### 🐛 Fixed Replay Navigation Error
- **Issue**: Clicking replay caused "page cannot be found" error
- **Root Cause**: Attempted to navigate to `/game/${id}` route that doesn't exist in SPA architecture
- **Solution**: Use state management via `onGameCreated` callback instead of URL routing
- **Files**: `apps/frontend/src/components/GameRoom.tsx`, `apps/frontend/src/app/page.tsx`

### 🤖 Fixed AI Stuck After Network Reconnection
- **Issue**: AI gets stuck in "thinking" state after player reconnects following network failure
- **Root Cause**: `join_game` handler didn't check if AI move was pending after reconnection
- **Solution**: Trigger `makeAIMove()` on reconnection if game is playing and it's AI's turn (black)
- **Files**: `apps/backend/src/sockets/index.ts`

### 🛡️ Enhanced Error Handling
- Added 10-second timeout with proper cleanup for replay button
- Clear error messages guide users on connection issues
- Fallback to lobby if navigation callback is missing
- Prevents multiple simultaneous replay attempts

## Technical Implementation

### Frontend Changes
- Added `RotateCcw` icon from lucide-react
- Imported `MatchmakingType` for replay creation
- Added optional `onGameCreated` prop to `GameRoom` component
- Socket event listeners for `game_created` and `game_matched`
- Automatic game transition on replay creation
- 10-second timeout for socket event cleanup

### Backend Changes
- Added AI move trigger in `join_game` handler for reconnection scenarios
- Checks if `game_mode === "free_play"` and `current_turn === "black"`
- Logging for debugging reconnection scenarios

## Testing
- ✅ Replay button in practice mode (FREE_PLAY)
- ✅ Replay button in competitive mode (with stakes)
- ✅ Network disconnection/reconnection during AI's turn
- ✅ Game state synchronization after reconnection
- ✅ Mobile layout on various screen sizes
- ✅ TypeScript compilation successful (frontend & backend)

## 🚀 Deployment Instructions

### **REQUIRED: Configure CORS in Railway**

After merging this PR, you **MUST** set the `CORS_ORIGIN` environment variable in Railway:

```bash
railway variables set CORS_ORIGIN="https://onchain-checkers.vercel.app"
```

Or for multiple environments:

```bash
railway variables set CORS_ORIGIN="https://onchain-checkers.vercel.app,http://localhost:3000"
```

Railway will automatically redeploy after setting the variable. The reconnection loop issue will be resolved once this is configured.

See `DEPLOYMENT_CORS_FIX.md` for detailed deployment and troubleshooting guide.

## Commits
1. `feat: Add replay button for quick rematch with same settings`
2. `fix: Fix replay navigation and AI reconnection issues`
3. `docs: Add PR description for replay button feature`
4. `fix: Resolve CORS reconnection loop and replay button navigation issues`

## Screenshots
The replay button appears in three locations:
- Desktop control panel (beside turn indicator)
- Mobile top bar (icon-only, beside turn indicator)
- Game completion modal (with "Lobby" button)

## Breaking Changes
None. All changes are backward compatible.

## Migration Required
No database migration needed. Uses existing game creation flow.

🤖 Generated with [Claude Code](https://claude.com/claude-code)

Co-Authored-By: Claude <noreply@anthropic.com>
