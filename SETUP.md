# SkillPot Checkers - Complete Setup Guide

## 📋 Prerequisites

- Node.js >= 18.0.0
- pnpm >= 8.0.0
- A Neon PostgreSQL database
- An Ethereum wallet with Base Sepolia testnet ETH
- Farcaster developer account (optional for testing)

## 🚀 Quick Start

### 1. Install Dependencies

```bash
pnpm install
```

### 2. Configure Smart Contracts

```bash
cd packages/contracts
cp .env.example .env
```

Edit `.env` and add:
```env
PRIVATE_KEY=your_wallet_private_key
BASE_SEPOLIA_RPC_URL=https://sepolia.base.org
FEE_WALLET=your_fee_recipient_address
SIGNATURE_PRIVATE_KEY=backend_signing_private_key
BASESCAN_API_KEY=your_basescan_api_key
```

### 3. Deploy Smart Contract

```bash
# Test the contracts
pnpm test

# Deploy to Base Sepolia
pnpm deploy:testnet
```

Save the deployed contract address! You'll need it for the next steps.

### 4. Configure Backend

```bash
cd apps/backend
cp .env.example .env
```

Edit `.env`:
```env
PORT=3001
NODE_ENV=development

# Database (create at https://neon.tech)
DATABASE_URL=postgresql://user:password@hostname/skillpot_checkers

# Smart Contract
RPC_URL=https://sepolia.base.org
CHECKERS_ESCROW_ADDRESS=<deployed_contract_address>
USDC_ADDRESS=0x036CbD53842c5426634e7929541eC2318f3dCF7e

# Must match the private key used in contract deployment
SIGNATURE_PRIVATE_KEY=<same_as_contracts>

# CORS
CORS_ORIGIN=http://localhost:3000

# Game Config
IDLE_TIMEOUT_MS=180000
ROOM_WAIT_TIMEOUT_MS=300000
```

### 5. Set Up Database

```bash
# Generate migration files
pnpm db:generate

# Run migrations
pnpm db:migrate
```

### 6. Configure Frontend

```bash
cd apps/frontend
cp .env.example .env.local
```

Edit `.env.local`:
```env
NEXT_PUBLIC_API_URL=http://localhost:3001
NEXT_PUBLIC_SOCKET_URL=http://localhost:3001

NEXT_PUBLIC_CHAIN_ID=84532
NEXT_PUBLIC_RPC_URL=https://sepolia.base.org
NEXT_PUBLIC_CHECKERS_ESCROW_ADDRESS=<deployed_contract_address>
NEXT_PUBLIC_USDC_ADDRESS=0x036CbD53842c5426634e7929541eC2318f3dCF7e
```

### 7. Run the Application

Open 3 terminal windows:

```bash
# Terminal 1: Backend
cd apps/backend
pnpm dev

# Terminal 2: Frontend
cd apps/frontend
pnpm dev

# Terminal 3 (optional): Build packages if needed
pnpm build
```

### 8. Access the Application

- Frontend: http://localhost:3000
- Backend API: http://localhost:3001
- Backend Health: http://localhost:3001/api/health

## 🧪 Testing

### Smart Contract Tests

```bash
cd packages/contracts
pnpm test
```

### Game Engine Tests

```bash
cd packages/game-engine
pnpm test
```

## 📝 Getting Test USDC

1. Visit https://faucet.circle.com
2. Select "Base Sepolia"
3. Enter your wallet address
4. Receive 10 test USDC

## 🎮 Playing a Game

1. **Connect Wallet**: Click "Connect Wallet" on the homepage
2. **Approve USDC**: You'll need to approve the contract to spend USDC
3. **Create Game**:
   - Select rule variant
   - Set stake amount
   - Choose auto-match or invite friend
4. **Wait for Opponent**: Another player joins or share invite code
5. **Play**: Make moves by clicking pieces and valid squares
6. **Win**: Winner automatically receives payout minus 0.5% fee

## 📦 Project Structure

```
skillpot-checkers/
├── apps/
│   ├── backend/          Express + Socket.IO server
│   └── frontend/         Next.js app
├── packages/
│   ├── contracts/        Hardhat smart contracts
│   ├── game-engine/      Checkers logic & validation
│   └── shared-types/     TypeScript types
```

## 🔑 Key Components

### Smart Contract (CheckersEscrow.sol)
- Handles USDC escrow
- Verifies winner signatures from backend
- Distributes payouts (99.5% to winner, 0.5% fee)
- Supports game cancellation

### Game Engine
- 6 checkers variants (American, International, French, Brazilian, Turkish, Russian)
- Move validation
- Win condition detection
- Board state management

### Backend Services
- **GameService**: Game lifecycle management
- **MatchmakingService**: Auto-match and invite system
- **SignatureService**: Signs winner reports for on-chain verification
- **Socket.IO**: Real-time game events

### Frontend
- **Lobby**: Create/join games
- **GameRoom**: Play checkers with real-time updates
- **Dashboard**: View stats and history
- **Wallet Integration**: wagmi + viem for Base network

## 🚨 Troubleshooting

### "Cannot find module" errors
```bash
# Rebuild all packages
pnpm clean
pnpm install
pnpm build
```

### Database connection fails
- Verify DATABASE_URL is correct
- Ensure Neon database is accessible
- Check firewall/network settings

### Contract deployment fails
- Ensure wallet has Base Sepolia ETH
- Verify RPC_URL is accessible
- Check PRIVATE_KEY format (no 0x prefix needed)

### Frontend won't connect to wallet
- Install MetaMask or another Web3 wallet
- Switch to Base Sepolia network
- Reload the page

## 🌐 Deployment

### Smart Contracts → Base Mainnet
```bash
cd packages/contracts
pnpm deploy:mainnet
```

### Backend → Railway/Fly.io
```bash
# Set environment variables on platform
# Deploy using platform CLI or Git integration
```

### Frontend → Vercel
```bash
vercel --prod
# Or connect GitHub repo in Vercel dashboard
```

## 📄 License

MIT

## 🤝 Support

For issues, please open a GitHub issue or contact the development team.

## 🎯 Next Steps

- [ ] Integrate Farcaster Frame SDK for seamless auth
- [ ] Add auto-cast on win feature
- [ ] Implement draw conditions
- [ ] Add spectator mode
- [ ] Build weekly leaderboard
- [ ] Add in-game chat
- [ ] Implement tournament brackets
