# Base Batches 03 Hackathon Application — Playmate

---

## 1. What is your product's unique value proposition?

Playmate is skill-based gaming infrastructure on Base that lets anyone, anywhere earn real USDC by competing at Chess and Checkers — games of pure skill, not speculation.

Unlike crypto games that disguise token trading as gameplay, Playmate creates genuine economic value: players stake USDC, compete head-to-head or in tournaments, and winners receive instant, trustless payouts. The architecture delivers web2 performance (sub-100ms game responses, zero loading friction) with web3 trustlessness (cryptographically signed results, automatic on-chain settlement).

But the deeper value is infrastructure: our Tournament-as-a-Service module lets anyone — DAOs, content creators, gaming clubs, brands — launch their own competitive micro-economy with zero technical knowledge. We're not just building a game. We're building the foundation for thousands of skill-based economies to flourish on Base.

---

## 2. What part of your product is onchain?

Everything involving money is on-chain:

- **Staking & Escrow**: `CheckersEscrowV4` on Base holds player stakes (USDC/USDT/DAI) for P2P matches. Neither player can access funds until settlement.
- **Game Settlement**: Results are settled on-chain via EIP-712 signed payloads. The backend's GAME_SIGNER wallet signs the outcome; the contract verifies the signature and releases funds automatically. Players never need to trust the platform.
- **Tournament Infrastructure**: `TournamentFactory` deploys Swiss and Single Elimination tournaments on-chain. `TournamentVault` holds all entry fees and prize pools. Prize distribution is executed on-chain.
- **Gasless Claims**: A RELAYER wallet submits settlement transactions on behalf of players — players never pay gas.
- **Fee Structure**: Platform fees (1% per match, capped at 10% for tournaments) are collected and withdrawn on-chain via role-restricted functions.

---

## 3. What is your ideal customer profile?

**Primary — Competitive Skill Players:**
Chess.com serves 150M users playing 35M games daily. These players already compete seriously; they want real stakes for real skill. Our ideal player is someone already spending hours on chess or checkers who wants their wins to mean something financially — globally accessible, no geographic restrictions, instant payouts.

**Secondary — Tournament Organizers:**
DAOs wanting to run weekly member tournaments. Content creators hosting championships for their communities. Local chess clubs going international. Brands sponsoring skill-based events with provably fair outcomes. Anyone who currently runs competitive events manually and wants verifiable, automated infrastructure.

**Tertiary — Farcaster/Base Native Users:**
Crypto-comfortable users embedded in the Base ecosystem who want skill-based earning beyond DeFi speculation.

---

## 4. What part of your product uses Base?

Playmate is built on Base end-to-end:

- **Smart contracts deployed on Base** (mainnet + Base Sepolia for testing): `CheckersEscrowV4`, `TournamentFactory`, `SwissTournamentFixed`, `SingleEliminationTournament`, `TournamentVault`, `TournamentGame`
- **USDC staking on Base**: Players use native Base USDC for all matches and tournaments
- **Gasless relayer on Base**: Our RELAYER wallet pays gas on Base so players experience zero friction
- **Farcaster MiniApp**: Playmate is deployed as a Farcaster Mini App — native to Base's social layer. Users can play directly inside Warpcast with auto-connected Farcaster wallets
- **Base Wallet UX**: Players can bridge from Ethereum via bridge.base.org and withdraw directly to Base addresses
- **Privy + Wagmi configured for Base**: Authentication and wallet infrastructure targets Base mainnet (chain ID: 8453) with Base Sepolia for development

---

## 6. What part of your product is magic or impressive?

**The hybrid architecture is the magic**: games run off-chain at web2 speeds (sub-100ms moves, real-time WebSocket sync), but money moves on-chain with cryptographic guarantees. Players get Chess.com smoothness; the blockchain is invisible until they check their wallet.

**Specific impressive parts:**

**1. Automatic Settlement**
When a match ends, the backend auto-signs the result with EIP-712 and the relayer submits the on-chain transaction — players receive USDC without touching MetaMask, paying gas, or doing anything. It just appears in their wallet.

**2. Tournament-as-a-Service**
A DAO with no technical knowledge can deploy a fully on-chain Swiss tournament with verifiable pairings, automated prize distribution, and emergency refund protection (7-day timeout) — all through a UI. This is genuinely new infrastructure for board game communities.

**3. Scale from Constraint**
A server crash during AI testing forced a complete infrastructure rethink. The platform now handles 1000+ concurrent players with sub-100ms response times using Redis caching (90% DB load reduction), optimized connection pooling, and an AI move queue — because free-tier constraints forced production-grade thinking from day one.

**4. Farcaster-Native Gameplay**
Open Warpcast, find the Mini App, play Chess for USDC against a stranger — all without leaving the app, all on Base. Social and financial infrastructure unified in one tap.

---

## 9. What is your unique insight or advantage in the market?

**The insight**: Chess.com proves 150 million people want to compete seriously at board games. The $2.3B online board games market exists and is growing. But it's locked inside centralized platforms with opaque systems, payment friction, and geographic restrictions. The players already exist — the trustless, globally accessible infrastructure doesn't.

**Our advantages:**

**1. Built for Skill, Not Speculation**
Most on-chain games are speculation vehicles where "gameplay" is a narrative around token trading. Playmate creates value through pure merit — your ranking and earnings reflect only your skill. This is a fundamentally different and more sustainable economic model.

**2. Founder-as-User Iteration**
Built by a non-developer who wore both creator and player hats simultaneously. Every feature was stress-tested as a real user: rage-quit handling emerged from an actual friend closing his browser mid-loss; Chess was added because a friend said "I don't play Checkers"; gasless UX was built because crypto friction caused real testers to drop off. The product reflects real human behavior, not developer assumptions.

**3. Infrastructure, Not Just a Game**
We realized early that hosting tournaments ourselves made us the centralized party we were trying to replace. Flipping to Tournament-as-a-Service means every community, DAO, and creator becomes a distribution channel. We get stronger as more tournament organizers build on us — network effects compound.

**4. Base + Farcaster Distribution**
Being a Farcaster Mini App gives us direct access to Base's most engaged social community without app store friction. Every shared game result or tournament invite is organic distribution to the exact audience that understands and uses on-chain value.

**5. Production-Grade Security from a Non-Developer Founder**
Going through Base's security review process forced a complete contract rebuild: reentrancy guards, role separation (ADMIN/SIGNER/RELAYER/FEE_COLLECTOR), pausability, and fee caps enforced at the contract level. The result is a system that holds real money with genuine security guarantees — rare at this stage.

---

## Challenges & Solutions

### Challenge 1: From Basic Escrow to Production-Ready Smart Contracts
My first escrow contract was embarrassingly simple: check if a user has USDC, deduct it, pay the winner. No approvals, minimal on-chain interaction. The wake-up call came during Base's security review — my own audit revealed critical vulnerabilities: no reentrancy protection, no emergency pause, no role-based access controls.

**Solution**: Rebuilt from the ground up using OpenZeppelin standards. Added reentrancy guards, pausable functionality, proper approval flows, and separated roles for defense-in-depth security. The contract evolved from "barely functional" to production-ready.

### Challenge 2: Players Gaming the System
During testing, a friend simply closed his browser to avoid a loss — no consequences, no record. Players would exploit any escape hatch.

**Solution**: Implemented comprehensive match state management: forfeit mechanisms with timeout penalties, draw offers requiring mutual consent, and disconnect handling that penalizes rage-quits but not network issues. Every match now reaches a definitive, recorded conclusion.

### Challenge 3: Server Crashes Under AI Load
Higher AI difficulty (multi-move lookahead) caused heap overflow crashes that took down all active games. One AI game could crash the whole server.

**Solution**: Used a performance optimizer subagent to identify bottlenecks. Integrated Upstash Redis to cache game states and AI move calculations (90% DB load reduction). Implemented an AI move queue for distributed processing. The free-tier crash problem became the foundation for production-scale infrastructure: 1000+ concurrent players, sub-100ms response times.

### Challenge 4: Single-Game Limitation
"I'd play if it had Chess, I don't know Checkers." One friend's comment revealed a market size problem.

**Solution**: Learned Chess rules from scratch and implemented the entire game logic — piece movement, castling, en passant, check/checkmate. The platform became game-agnostic infrastructure.

### Challenge 5: From Feature to Infrastructure
Tournaments started as a marketing idea. Then I asked: what does it mean in practice if the platform hosts every tournament? That's a bottleneck. I'd become the centralized party I was trying to replace.

**Solution**: Flipped the model entirely. Instead of tournaments as a platform feature, built Tournament-as-a-Service infrastructure. Anyone can create tournaments. I don't host tournaments, I provide the tools for communities to host their own.

### Challenge 6: Crypto Complexity as Onboarding Barrier
Early testers who weren't crypto-native struggled with wallet setup, gas fees, and transaction signing.

**Solution**: Integrated Privy for authentication (email/social login), implemented gasless transactions via relayer infrastructure, and designed the UX so users could play without understanding they're using blockchain. The technology became invisible; the experience became accessible.
