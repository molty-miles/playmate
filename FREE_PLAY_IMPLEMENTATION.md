# Free Play Mode Implementation

## Overview
Free Play mode allows users to practice checkers against AI opponents without staking USDC. This feature includes three difficulty levels and is fully integrated into the game system.

## What Was Implemented

### 1. Database Schema Changes
**File**: `apps/backend/src/db/schema.ts`
- Added `game_mode` enum: `competitive`, `free_play`
- Added `ai_difficulty` enum: `easy`, `medium`, `hard`
- Added columns to `games` table:
  - `game_mode` (default: `competitive`)
  - `ai_difficulty` (nullable)

**Migration**: `apps/backend/drizzle/0001_add_free_play_mode.sql`
- To run: `pnpm --filter @onchain-checkers/backend db:migrate`

### 2. AI Service
**File**: `apps/backend/src/services/AIService.ts`

Three difficulty levels implemented:
- **Easy**: Random move selection from all legal moves
- **Medium**: Prioritizes captures, evaluates piece positions
- **Hard**: Minimax algorithm with alpha-beta pruning (depth 4)

### 3. Backend Game Service Updates
**File**: `apps/backend/src/services/GameService.ts`

Changes:
- Updated `createGame()` to handle free play mode
  - For free play: `stake = "0"`, `player2_id = player1_id`, `status = "playing"`
  - Game starts immediately without matchmaking
- Added `makeAIMove()` method for AI move execution
- Added `isFreePlayGame()` helper method
- Updated `endGame()` to skip stats updates for free play games

### 4. Socket Handler Updates
**File**: `apps/backend/src/sockets/index.ts`

Changes:
- Added `makeAIMove()` helper function with 800ms delay for natural feel
- Updated `create_game` handler to immediately start free play games
- Updated `make_move` handler to trigger AI moves after player moves
- AI automatically moves when it's their turn (black player)

### 5. Frontend GameRoom Updates
**File**: `apps/frontend/src/components/GameRoom.tsx`

UI Changes:
- Shows 🤖 robot emoji for AI opponents
- Displays "Practice Mode" header for free play games
- Hides stakes and prize pool for free play
- Shows AI difficulty in opponent info
- Updates turn indicator: "🤖 AI Thinking..." vs "⏳ Opponent Thinking..."

### 6. Frontend Free Play Lobby
**File**: `apps/frontend/src/components/FreePlayLobby.tsx` (Already implemented)

Features:
- Rule type selection
- Three difficulty buttons with emojis (😊 Easy, 🤔 Medium, 😈 Hard)
- Info banner explaining free play mode
- "Start Practice Game" button

## How It Works

1. **User Creates Free Play Game**:
   ```typescript
   socket.emit("create_game", {
     rule_type: "american",
     stake: "0",
     matchmaking_type: "auto",
     game_mode: "free_play",
     ai_difficulty: "medium"
   });
   ```

2. **Backend Creates and Starts Game**:
   - Game created with `status: "playing"`
   - `player2_id` set to same as `player1_id` (AI opponent)
   - No matchmaking needed
   - `game_started` event emitted immediately

3. **Player Makes Move**:
   - Player makes move as usual
   - Move validated and applied
   - `move_made` event emitted

4. **AI Responds**:
   - After player move, `makeAIMove()` triggered
   - 800ms delay for natural feel
   - AI calculates move based on difficulty
   - AI move applied and emitted
   - Cycle continues

5. **Game Ends**:
   - Winner determined as normal
   - Stats NOT updated (practice doesn't count)
   - No blockchain transactions

## AI Difficulty Details

### Easy
- Randomly selects from all legal moves
- Good for absolute beginners

### Medium
- Prioritizes capture moves
- Evaluates piece positions (advance, center control)
- Adds randomness by picking from top 3 moves
- Good for intermediate players

### Hard
- Minimax algorithm with alpha-beta pruning
- Looks ahead 4 moves (2 full turns)
- Evaluates material count and positioning
- Strong play for advanced practice

## Testing

To test the implementation:

1. Start backend: `pnpm --filter @onchain-checkers/backend dev`
2. Start frontend: `pnpm --filter @onchain-checkers/frontend dev`
3. Navigate to "Practice" tab
4. Select rule type and difficulty
5. Click "Start Practice Game"
6. Play against the AI

## Database Migration

Before deploying, run the migration:

```bash
cd apps/backend
pnpm db:migrate
```

This will add the required columns and enums to the database.

## Key Features

✅ No USDC stakes required (stake = "0")
✅ Three AI difficulty levels
✅ Practice games don't count toward player stats
✅ Immediate game start (no waiting for opponent)
✅ Beautiful UI showing AI opponent
✅ Responsive on mobile and desktop
✅ Same rule validation as competitive games

## Future Enhancements

Potential improvements:
- Add AI personalities/names
- Track free play stats separately
- Add replay/analysis features
- Implement more difficulty levels
- Add AI move explanations
