# Smart Contract Address Configuration

This document explains where to add the deployed contract address after successful deployment.

## After Deploying CheckersEscrow Contract

Once you successfully run `pnpm deploy:testnet` (or `deploy:mainnet`), you will receive output like:

```
✅ CheckersEscrow deployed to: 0xYourContractAddressHere
```

## Update the Following Files

### 1. Backend Environment (`apps/backend/.env`)

```env
CHECKERS_ESCROW_ADDRESS=0xYourContractAddressHere
```

**Location**: Line 10 in `apps/backend/.env`

**Why**: Backend needs this to:
- Monitor contract events
- Generate signatures for winner verification
- Validate on-chain game states

---

### 2. Frontend Environment (`apps/frontend/.env`)

```env
NEXT_PUBLIC_CHECKERS_ESCROW_ADDRESS=0xYourContractAddressHere
```

**Location**: Line 8 in `apps/frontend/.env`

**Why**: Frontend needs this to:
- Call `createGame()` when user stakes USDC
- Call `joinGame()` when player 2 joins
- Call `reportWinner()` to claim winnings
- Display contract interactions in wallet

---

## How to Update

### Manual Method

1. Open each file in a text editor
2. Find the line with `CHECKERS_ESCROW_ADDRESS=`
3. Replace the value with your deployed contract address
4. Save the file

### Command Line Method

```bash
# Set your contract address
CONTRACT_ADDRESS="0xYourContractAddressHere"

# Update backend .env
sed -i "s/CHECKERS_ESCROW_ADDRESS=.*/CHECKERS_ESCROW_ADDRESS=${CONTRACT_ADDRESS}/" apps/backend/.env

# Update frontend .env
sed -i "s/NEXT_PUBLIC_CHECKERS_ESCROW_ADDRESS=.*/NEXT_PUBLIC_CHECKERS_ESCROW_ADDRESS=${CONTRACT_ADDRESS}/" apps/frontend/.env
```

---

## Verify Configuration

After updating, verify the configuration:

```bash
# Check backend
grep CHECKERS_ESCROW_ADDRESS apps/backend/.env

# Check frontend
grep NEXT_PUBLIC_CHECKERS_ESCROW_ADDRESS apps/frontend/.env
```

Both should show the same contract address.

---

## Full Deployment Flow

```bash
# 1. Deploy contract
cd packages/contracts
pnpm deploy:testnet

# 2. Copy the contract address from output
# Example: ✅ CheckersEscrow deployed to: 0xABC123...

# 3. Update environment files
CONTRACT_ADDRESS="0xABC123..."  # Replace with actual address
sed -i "s/CHECKERS_ESCROW_ADDRESS=.*/CHECKERS_ESCROW_ADDRESS=${CONTRACT_ADDRESS}/" ../../apps/backend/.env
sed -i "s/NEXT_PUBLIC_CHECKERS_ESCROW_ADDRESS=.*/NEXT_PUBLIC_CHECKERS_ESCROW_ADDRESS=${CONTRACT_ADDRESS}/" ../../apps/frontend/.env

# 4. Restart services to pick up new address
cd ../..
pnpm dev
```

---

## Contract Addresses by Network

### Base Sepolia Testnet

- **USDC**: `0x036CbD53842c5426634e7929541eC2318f3dCF7e` (pre-configured)
- **CheckersEscrow**: *(to be deployed)*

### Base Mainnet

- **USDC**: `0x833589fCD6eDb6E08f4c7C32D4f71b54bdA02913` (pre-configured)
- **CheckersEscrow**: *(to be deployed)*

---

## Important Notes

1. **Different Networks Need Different Deployments**
   - Testnet contract address will be different from mainnet
   - Use correct RPC URL and contract address for each environment

2. **Verification**
   - After deployment, verify contract on Basescan
   - Use command provided in deployment output

3. **ABI Updates**
   - Contract ABI is automatically generated during compilation
   - Located in `packages/contracts/artifacts/contracts/CheckersEscrow.sol/CheckersEscrow.json`
   - Frontend should import this for contract interaction

4. **Testing**
   - Always test on Sepolia testnet first
   - Verify all contract functions work before mainnet deployment
   - Test with small amounts on testnet

---

## Troubleshooting

**Issue**: Frontend can't connect to contract

**Solution**:
- Verify `NEXT_PUBLIC_` prefix on frontend env var
- Restart Next.js dev server after changing .env
- Check browser console for connection errors

**Issue**: Backend can't read contract events

**Solution**:
- Verify RPC_URL is set correctly
- Check that contract address is correct
- Verify deployer account has gas

**Issue**: "Invalid contract address" error

**Solution**:
- Ensure address starts with `0x`
- Verify address is checksummed (correct capitalization)
- Confirm contract is deployed on the correct network

---

## Security Reminder

🔒 **Never commit .env files to git**

The `.gitignore` should already exclude `.env` files, but always verify:

```bash
# Check what git sees
git status

# .env files should NOT appear in untracked/tracked files
```

If you accidentally committed private keys:
1. Immediately rotate all keys
2. Generate new wallets
3. Remove from git history using `git filter-branch` or BFG Repo-Cleaner
