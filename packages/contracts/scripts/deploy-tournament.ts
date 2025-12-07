import { ethers } from "hardhat";
import * as dotenv from "dotenv";

dotenv.config();

/**
 * Tournament Contracts Deployment Script for Base Sepolia
 * 
 * Deployment Order (dependencies first):
 * 1. TournamentVault (implementation)
 * 2. SwissTournament (implementation)
 * 3. SingleEliminationTournament (implementation)
 * 4. TournamentGame
 * 5. TournamentFactory (uses all above as beacon implementations)
 * 
 * Run with: npx hardhat run scripts/deploy-tournament.ts --network baseSepolia
 */

async function main() {
    const [deployer] = await ethers.getSigners();

    console.log("=".repeat(60));
    console.log("TOURNAMENT CONTRACTS DEPLOYMENT - BASE SEPOLIA");
    console.log("=".repeat(60));
    console.log(`Deployer: ${deployer.address}`);
    console.log(`Balance: ${ethers.formatEther(await ethers.provider.getBalance(deployer.address))} ETH`);
    console.log("=".repeat(60));

    // Configuration
    const USDC_ADDRESS = process.env.USDC_ADDRESS || "0x036CbD53842c5426634e7929541eC2318f3dCF7e"; // Base Sepolia USDC
    const FEE_COLLECTOR = process.env.FEE_COLLECTOR_ADDRESS || deployer.address;

    console.log("\n📋 Configuration:");
    console.log(`   USDC Address: ${USDC_ADDRESS}`);
    console.log(`   Fee Collector: ${FEE_COLLECTOR}`);

    // ============================================================
    // STEP 1: Deploy TournamentVault Implementation
    // ============================================================
    console.log("\n1️⃣ Deploying TournamentVault implementation...");
    const TournamentVault = await ethers.getContractFactory("TournamentVault");
    const vaultImpl = await TournamentVault.deploy();
    await vaultImpl.waitForDeployment();
    const vaultImplAddress = await vaultImpl.getAddress();
    console.log(`   ✅ TournamentVault impl: ${vaultImplAddress}`);

    // ============================================================
    // STEP 2: Deploy SwissTournament Implementation
    // ============================================================
    console.log("\n2️⃣ Deploying SwissTournament implementation...");
    const SwissTournament = await ethers.getContractFactory("SwissTournament");
    const swissImpl = await SwissTournament.deploy();
    await swissImpl.waitForDeployment();
    const swissImplAddress = await swissImpl.getAddress();
    console.log(`   ✅ SwissTournament impl: ${swissImplAddress}`);

    // ============================================================
    // STEP 3: Deploy SingleEliminationTournament Implementation
    // ============================================================
    console.log("\n3️⃣ Deploying SingleEliminationTournament implementation...");
    const SingleEliminationTournament = await ethers.getContractFactory("SingleEliminationTournament");
    const elimImpl = await SingleEliminationTournament.deploy();
    await elimImpl.waitForDeployment();
    const elimImplAddress = await elimImpl.getAddress();
    console.log(`   ✅ SingleEliminationTournament impl: ${elimImplAddress}`);

    // ============================================================
    // STEP 4: Deploy TournamentGame
    // ============================================================
    console.log("\n4️⃣ Deploying TournamentGame...");
    const TournamentGame = await ethers.getContractFactory("TournamentGame");

    // User-provided addresses
    const ADMIN_ADDRESS = "0xE8D04D8645f74445F73c07E5a0fBC30B82b7c663";
    const SIGNER_ADDRESS = "0x3E91068E0B74960575c29fDe3af7cA26626327Fe"; // Backend oracle/signer

    // Constructor: (admin, signer, feeCollector)
    const tournamentGame = await TournamentGame.deploy(
        ADMIN_ADDRESS,     // admin
        SIGNER_ADDRESS,    // signer (oracle)
        FEE_COLLECTOR      // feeCollector
    );
    await tournamentGame.waitForDeployment();
    const gameAddress = await tournamentGame.getAddress();
    console.log(`   ✅ TournamentGame: ${gameAddress}`);

    // ============================================================
    // STEP 5: Deploy TournamentFactory
    // ============================================================
    console.log("\n5️⃣ Deploying TournamentFactory...");
    const TournamentFactory = await ethers.getContractFactory("TournamentFactory");
    const factory = await TournamentFactory.deploy(
        swissImplAddress,      // Swiss tournament implementation
        elimImplAddress,       // Single elimination implementation
        vaultImplAddress,      // Vault implementation
        USDC_ADDRESS,          // Payment token (USDC)
        FEE_COLLECTOR,         // Platform fee collector
        gameAddress            // Tournament game contract
    );
    await factory.waitForDeployment();
    const factoryAddress = await factory.getAddress();
    console.log(`   ✅ TournamentFactory: ${factoryAddress}`);

    // ============================================================
    // DEPLOYMENT SUMMARY
    // ============================================================
    console.log("\n" + "=".repeat(60));
    console.log("🎉 DEPLOYMENT COMPLETE!");
    console.log("=".repeat(60));
    console.log("\n📋 Contract Addresses (save these!):\n");
    console.log(`TOURNAMENT_VAULT_IMPL=${vaultImplAddress}`);
    console.log(`SWISS_TOURNAMENT_IMPL=${swissImplAddress}`);
    console.log(`SINGLE_ELIM_IMPL=${elimImplAddress}`);
    console.log(`TOURNAMENT_GAME=${gameAddress}`);
    console.log(`TOURNAMENT_FACTORY=${factoryAddress}`);

    console.log("\n📋 Add to your .env files:\n");
    console.log("# Backend (.env)");
    console.log(`TOURNAMENT_FACTORY_ADDRESS=${factoryAddress}`);
    console.log(`TOURNAMENT_GAME_ADDRESS=${gameAddress}`);
    console.log("");
    console.log("# Frontend (.env.local)");
    console.log(`NEXT_PUBLIC_TOURNAMENT_FACTORY_ADDRESS=${factoryAddress}`);
    console.log(`NEXT_PUBLIC_TOURNAMENT_GAME_ADDRESS=${gameAddress}`);

    // Wait for confirmations
    console.log("\n⏳ Waiting for block confirmations...");
    await factory.deploymentTransaction()?.wait(5);

    console.log("\n📋 Verify contracts on BaseScan:\n");
    console.log(`npx hardhat verify --network baseSepolia ${vaultImplAddress}`);
    console.log(`npx hardhat verify --network baseSepolia ${swissImplAddress}`);
    console.log(`npx hardhat verify --network baseSepolia ${elimImplAddress}`);
    console.log(`npx hardhat verify --network baseSepolia ${gameAddress} ${deployer.address} ${deployer.address} ${FEE_COLLECTOR}`);
    console.log(`npx hardhat verify --network baseSepolia ${factoryAddress} ${swissImplAddress} ${elimImplAddress} ${vaultImplAddress} ${USDC_ADDRESS} ${FEE_COLLECTOR} ${gameAddress}`);

    console.log("\n" + "=".repeat(60));
}

main()
    .then(() => process.exit(0))
    .catch((error) => {
        console.error(error);
        process.exit(1);
    });
