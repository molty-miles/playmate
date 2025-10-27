# Integration Guide: WebSocket, Matchmaking & Database

This guide explains the real-time WebSocket communication, matchmaking system, and database setup that has been implemented.

## Overview

The following features have been fully integrated:

✅ **Database Migrations** - Complete schema migration files for Neon DB
✅ **Real-time WebSocket Communication** - Socket.IO client and server integration
✅ **Matchmaking Logic** - Auto-matching players with same stake and rules
✅ **Farcaster Authentication** - Socket.IO middleware for user verification
✅ **Frontend Game Flow** - Lobby and GameRoom with live updates

---

## Database Setup

### 1. Migration Files

Migration files have been generated in `apps/backend/drizzle/`:

```
apps/backend/drizzle/
└── 0000_true_ultragirl.sql  # Initial schema migration
```

### 2. Run Migrations

Once you've set the `DATABASE_URL` in `apps/backend/.env`, run:

```bash
cd apps/backend
pnpm db:migrate
```

This will create all tables:
- `users` - User profiles with Farcaster ID and wallet
- `games` - Game state, players, stakes, board state
- `moves` - Move history with board snapshots
- `transactions` - On-chain transaction tracking
- `leaderboard` - Player rankings

### 3. Neon DB Configuration

Update `apps/backend/.env`:

```env
DATABASE_URL=postgresql://user:password@your-neon-db-host/database
```

**Note**: The migration system is configured for Neon DB's PostgreSQL format.

---

## WebSocket Communication Flow

### Architecture

```
Frontend (Socket.IO Client)
    ↕ WebSocket (with Farcaster auth)
Backend Socket.IO Server
    ↕
Game Service → Matchmaking Service → Database
```

### Authentication Flow

1. Frontend connects with Farcaster credentials:
```typescript
const socket = initializeSocket({
  farcaster_id: "user_fid_123",
  wallet_address: "0x..."
});
```

2. Backend middleware validates and creates/updates user:
```typescript
// apps/backend/src/middleware/socketAuth.ts
// Verifies farcaster_id, creates user if new, updates wallet if changed
```

3. Socket connection is authenticated and `userId` is attached to socket

### Game Creation Flow

**Frontend → Backend:**
```typescript
socket.emit("create_game", {
  rule_type: "american",
  stake: "10000000", // 10 USDC in smallest unit
  matchmaking_type: "auto" // or "invite"
});
```

**Backend → Frontend:**
```typescript
socket.on("game_created", (game) => {
  // Game created, now in matchmaking queue (if auto)
  // Or waiting for invite code join (if invite)
});
```

**If auto-match found:**
```typescript
socket.on("game_matched", (game) => {
  // Opponent found! Game has player1 and player2
});

socket.on("game_started", (game) => {
  // Game is now in "playing" status
});
```

### Join Game Flow

**Join via Invite Code:**
```typescript
socket.emit("join_game", {
  invite_code: "ABC12345"
});
```

**Join via Game ID:**
```typescript
socket.emit("join_game", {
  game_id: "uuid-here"
});
```

### Gameplay Flow

**Make a move:**
```typescript
socket.emit("make_move", {
  game_id: "uuid",
  move: {
    from: { row: 5, col: 0 },
    to: { row: 4, col: 1 }
  }
});
```

**Receive move updates:**
```typescript
socket.on("move_made", (moveData) => {
  // Update board with new state
  // moveData.board_state_after contains new board
});

socket.on("invalid_move", (reason) => {
  // Move was rejected
});

socket.on("game_ended", (game) => {
  // Game completed, game.winner_id has winner
});
```

---

## Matchmaking System

### How It Works

The matchmaking service maintains queues by `{rule_type}:{stake}`:

1. Player creates game with `matchmaking_type: "auto"`
2. Game is added to queue: `american:10000000`
3. If another game is in the same queue, they are matched:
   - Player2 from Game B joins Game A
   - Game B is cancelled
   - Both players notified via `game_matched` event
4. Game automatically transitions to `playing` status

### Queue Management

**Implementation:** `apps/backend/src/services/MatchmakingService.ts:68-121`

**Features:**
- Verifies both games are still in "waiting" status
- Handles race conditions (game may have been joined manually)
- Automatically retries if one game is no longer available
- Cleans up stale queue entries every 5 minutes (300s)

**Queue Key Format:**
```
{rule_type}:{stake_in_smallest_unit}
```

Examples:
- `american:10000000` - American Checkers, 10 USDC
- `international:5000000` - International Draughts, 5 USDC

---

## Frontend Integration

### Setup Socket Provider

Wrap your app with `SocketProvider`:

```typescript
// For development (mock auth)
import { MockSocketProvider } from "@/lib/SocketProvider";

function App() {
  return (
    <MockSocketProvider>
      <YourApp />
    </MockSocketProvider>
  );
}
```

```typescript
// For production (real Farcaster auth)
import { SocketProvider } from "@/lib/SocketProvider";
import { useFarcasterAuth } from "./your-farcaster-hook";

function App() {
  const { fid, walletAddress } = useFarcasterAuth();

  return (
    <SocketProvider
      farcaster_id={fid}
      wallet_address={walletAddress}
    >
      <YourApp />
    </SocketProvider>
  );
}
```

### Use Socket in Components

**Lobby Component** (`apps/frontend/src/components/Lobby.tsx`):
- ✅ Create game with Socket.IO
- ✅ Join game with invite code
- ✅ Listen for game_created, game_matched events
- ✅ Handle errors and connection status

**GameRoom Component** (`apps/frontend/src/components/GameRoom.tsx`):
- ✅ Fetch initial game state via API
- ✅ Join game room via Socket.IO
- ✅ Send moves via Socket.IO
- ✅ Receive move updates in real-time
- ✅ Detect game end

---

## API Endpoints

The backend also exposes REST API endpoints:

**Get Game:**
```
GET /api/games/:gameId
```

**Create User:**
```
POST /api/users
Body: { farcaster_id, wallet_address }
```

**Get Dashboard:**
```
GET /api/dashboard/:userId
```

**Get Leaderboard:**
```
GET /api/leaderboard
```

**Sign Winner (for smart contract):**
```
POST /api/games/:gameId/sign-winner
Body: { winner_address }
```

---

## Testing the Integration

### 1. Start Backend

```bash
cd apps/backend
pnpm dev
```

Server starts on `http://localhost:3001`

### 2. Start Frontend

```bash
cd apps/frontend
pnpm dev
```

App starts on `http://localhost:3000`

### 3. Test Matchmaking

1. Open two browser windows
2. Window 1: Create game with "Auto-Match"
3. Window 2: Create game with same rule type and stake
4. Both players should be matched automatically
5. Game should start and both can make moves

### 4. Test Invite Code

1. Window 1: Create game with "Invite Friend"
2. Copy the invite code shown
3. Window 2: Join with that invite code
4. Game should start

---

## Environment Variables

### Backend (`apps/backend/.env`)

```env
# Server
PORT=3001
NODE_ENV=development

# Database (UPDATE THIS)
DATABASE_URL=postgresql://user:password@your-neon-db-host/database

# Smart Contract
RPC_URL=https://sepolia.base.org
CHECKERS_ESCROW_ADDRESS=  # After deployment
USDC_ADDRESS=0x036CbD53842c5426634e7929541eC2318f3dCF7e

# Signature Service
SIGNATURE_PRIVATE_KEY=0x...  # Backend signing key

# Farcaster (if using Farcaster OAuth)
FARCASTER_CLIENT_ID=
FARCASTER_SECRET=

# CORS
CORS_ORIGIN=http://localhost:3000
```

### Frontend (`apps/frontend/.env`)

```env
# API
NEXT_PUBLIC_API_URL=http://localhost:3001
NEXT_PUBLIC_SOCKET_URL=http://localhost:3001

# Blockchain
NEXT_PUBLIC_CHAIN_ID=84532
NEXT_PUBLIC_RPC_URL=https://sepolia.base.org
NEXT_PUBLIC_CHECKERS_ESCROW_ADDRESS=  # After deployment
NEXT_PUBLIC_USDC_ADDRESS=0x036CbD53842c5426634e7929541eC2318f3dCF7e

# Farcaster
NEXT_PUBLIC_FARCASTER_CLIENT_ID=
```

---

## File Changes Summary

### Backend Changes

**New Files:**
- `apps/backend/drizzle/0000_true_ultragirl.sql` - Database migration
- `apps/backend/src/middleware/socketAuth.ts` - Socket.IO auth middleware

**Modified Files:**
- `apps/backend/src/index.ts` - Added socket auth middleware
- `apps/backend/src/services/MatchmakingService.ts` - Implemented matching logic
- `apps/backend/src/services/GameService.ts` - Added cancelGame method
- `apps/backend/src/db/schema.ts` - Fixed BigInt defaults for migrations

### Frontend Changes

**New Files:**
- `apps/frontend/src/lib/socket.ts` - Socket.IO client utilities
- `apps/frontend/src/lib/useSocket.ts` - React hooks for Socket.IO
- `apps/frontend/src/lib/SocketProvider.tsx` - Provider component with auth

**Modified Files:**
- `apps/frontend/src/components/Lobby.tsx` - Full Socket.IO integration
- `apps/frontend/src/components/GameRoom.tsx` - Real-time game updates

---

## Next Steps

### Required for Production

1. **Setup Neon Database**
   - Create database on Neon
   - Update `DATABASE_URL` in backend `.env`
   - Run migrations

2. **Integrate Real Farcaster Auth**
   - Install Farcaster Frame SDK
   - Replace `MockSocketProvider` with real auth
   - Pass actual `farcaster_id` and `wallet_address` to `SocketProvider`

3. **Deploy Smart Contract**
   - Follow `DEPLOYMENT_STATUS.md` instructions
   - Update contract addresses in `.env` files

4. **Smart Contract Integration**
   - Connect frontend to CheckersEscrow contract
   - Call `createGame()` when staking USDC
   - Call `joinGame()` when player2 joins
   - Call `reportWinner()` after game ends

### Optional Enhancements

- **Reconnection Handling** - Save game state in localStorage, restore on reconnect
- **Player Timeouts** - Auto-forfeit if player doesn't move within time limit
- **Chat System** - Add real-time chat between players
- **Spectator Mode** - Allow watching ongoing games
- **Replay System** - Review past games from move history

---

## Troubleshooting

### Socket Connection Fails

**Symptom:** Frontend shows "Connecting to server..." indefinitely

**Solutions:**
1. Check backend is running on port 3001
2. Verify `NEXT_PUBLIC_SOCKET_URL` in frontend `.env`
3. Check browser console for CORS errors
4. Verify `CORS_ORIGIN` in backend `.env` includes frontend URL

### Authentication Error

**Symptom:** Socket connection rejected with "Authentication required"

**Solutions:**
1. Ensure `SocketProvider` is wrapping your app
2. Check `farcaster_id` and `wallet_address` are being passed
3. Verify database is running and migrations applied
4. Check backend logs for authentication errors

### Matchmaking Not Working

**Symptom:** Auto-match doesn't find opponent

**Solutions:**
1. Ensure both games have identical `rule_type` and `stake`
2. Check backend logs for matchmaking queue status
3. Verify both games are in "waiting" status in database
4. Try different stake amounts (must match exactly)

### Moves Not Updating

**Symptom:** Moves sent but board doesn't update

**Solutions:**
1. Check `game_started` event was received (status = "playing")
2. Verify it's your turn before making move
3. Check backend logs for move validation errors
4. Ensure `move_made` event listener is registered

---

## Code References

**Matchmaking Implementation:**
`apps/backend/src/services/MatchmakingService.ts:68-121`

**Socket Auth Middleware:**
`apps/backend/src/middleware/socketAuth.ts`

**Socket Event Handlers:**
`apps/backend/src/sockets/index.ts`

**Frontend Socket Hooks:**
`apps/frontend/src/lib/useSocket.ts`

**Lobby Integration:**
`apps/frontend/src/components/Lobby.tsx:23-99`

**GameRoom Integration:**
`apps/frontend/src/components/GameRoom.tsx:24-128`

---

## Support

For issues or questions:
1. Check backend logs: `apps/backend` console output
2. Check frontend console: Browser developer tools
3. Review `DEPLOYMENT_STATUS.md` for deployment blockers
4. Check database connection with `pnpm db:studio` (Drizzle Studio)

---

**Status**: ✅ Core integration complete
**Ready for**: Development testing
**Requires for production**: Database URL, Farcaster auth, smart contract deployment
