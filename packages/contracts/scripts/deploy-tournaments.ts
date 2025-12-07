import { ethers } from "hardhat";
import * as dotenv from "dotenv";
dotenv.config();

/**
 * Deploy Tournament Implementation Contracts
 * This script deploys the fixed tournament implementations for use with TournamentFactory
 * 
 * Usage: npx hardhat run scripts/deploy-tournaments.ts --network baseSepolia
 */
async function main() {
    console.log("🚀 Deploying Tournament Implementation Contracts...\n");

    const [deployer] = await ethers.getSigners();
    console.log(`Deploying with account: ${deployer.address}`);
    console.log(`Account balance: ${ethers.formatEther(await ethers.provider.getBalance(deployer.address))} ETH\n`);

    // ==============================
    // 1. Deploy SwissTournamentFixed
    // ==============================
    console.log("📦 Deploying SwissTournamentFixed...");
    const SwissTournament = await ethers.getContractFactory("SwissTournamentFixed");
    const swiss = await SwissTournament.deploy();
    await swiss.waitForDeployment();
    const swissAddress = await swiss.getAddress();
    console.log(`✅ SwissTournamentFixed deployed to: ${swissAddress}`);

    // ==============================
    // 2. Deploy SingleEliminationTournamentFixed
    // ==============================
    console.log("\n📦 Deploying SingleEliminationTournamentFixed...");
    const EliminationTournament = await ethers.getContractFactory("SingleEliminationTournamentFixed");
    const elimination = await EliminationTournament.deploy();
    await elimination.waitForDeployment();
    const eliminationAddress = await elimination.getAddress();
    console.log(`✅ SingleEliminationTournamentFixed deployed to: ${eliminationAddress}`);

    // ==============================
    // Summary
    // ==============================
    console.log("\n" + "=".repeat(60));
    console.log("📋 DEPLOYMENT SUMMARY");
    console.log("=".repeat(60));
    console.log(`SwissTournamentFixed:             ${swissAddress}`);
    console.log(`SingleEliminationTournamentFixed: ${eliminationAddress}`);
    console.log("=".repeat(60));

    console.log("\n📝 Next Steps:");
    console.log("1. Update TournamentFactory with new implementation addresses");
    console.log("2. Or redeploy TournamentFactory with these addresses");
    console.log("\n💡 To verify on BaseScan:");
    console.log(`npx hardhat verify --network baseSepolia ${swissAddress}`);
    console.log(`npx hardhat verify --network baseSepolia ${eliminationAddress}`);

    // Return addresses for use in other scripts
    return {
        swissTournament: swissAddress,
        eliminationTournament: eliminationAddress
    };
}

main()
    .then((addresses) => {
        console.log("\n✅ Deployment complete!");
        process.exit(0);
    })
    .catch((error) => {
        console.error("\n❌ Deployment failed:", error);
        process.exit(1);
    });
