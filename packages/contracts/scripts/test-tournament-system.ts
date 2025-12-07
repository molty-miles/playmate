import { ethers } from "hardhat";
import * as dotenv from "dotenv";
dotenv.config();

/**
 * Test Tournament System - Verify Factory can create tournaments
 */

const ADDRESSES = {
    TOURNAMENT_VAULT: "0x54A8eBa75C3c1D7EAc81Be73e62E8d2cA3E1bdb0",
    TOURNAMENT_GAME: "0xee15DF0af2FBC973e8Aa842360ee0cef13aB866c",
    TOURNAMENT_FACTORY: "0xB261656771530bcD9f1Ea87937fD6E0bF4Ea7D59",
    SWISS_TOURNAMENT: "0x1F7a54439d5b0335A9bEa47f77bad92fB8450A5c",
    SINGLE_ELIMINATION: "0x14350a838D0630e3496eF7856bf5165E2B404B40",
    USDC: "0x036CbD53842c5426634e7929541eC2318f3dCF7e"
};

const FACTORY_ABI = [
    "function tournamentCount() view returns (uint256)",
    "function swissImplementation() view returns (address)",
    "function eliminationImplementation() view returns (address)",
    "function vaultImplementation() view returns (address)",
    "function tournamentGame() view returns (address)",
    "function paymentToken() view returns (address)",
    "function getTournamentAddress(uint256) view returns (address)",
    "function getVaultAddress(uint256) view returns (address)",
    "function createTournament(tuple(uint8 tournamentType, string name, string description, uint256 maxPlayers, uint8 registrationMode, uint256 entryFee, uint256 startTime, uint256 endTime, address host, address gameAddress, uint8 seedingMode, address[] whitelist, bytes32 passcodeHash, tuple(uint256 firstPlaceBps, uint256 secondPlaceBps, uint256 thirdPlaceBps, uint256 fourthPlaceBps, uint256 platformFeeBps) prizes, bool autoStart, uint256 minPlayers, address[] seedList, uint256 bracketSize) params, uint256 initialPrizePool) payable returns (uint256)"
];

async function main() {
    console.log("🧪 Testing Tournament System\n");
    console.log("=".repeat(60));

    const [signer] = await ethers.getSigners();
    console.log(`Test account: ${signer.address}`);
    console.log(`Balance: ${ethers.formatEther(await ethers.provider.getBalance(signer.address))} ETH\n`);

    // Connect to Factory
    const factory = new ethers.Contract(ADDRESSES.TOURNAMENT_FACTORY, FACTORY_ABI, signer);

    // Test 1: Read Factory State
    console.log("📋 TEST 1: Factory State\n");
    try {
        const count = await factory.tournamentCount();
        const swissImpl = await factory.swissImplementation();
        const elimImpl = await factory.eliminationImplementation();
        const vaultImpl = await factory.vaultImplementation();
        const game = await factory.tournamentGame();
        const token = await factory.paymentToken();

        console.log(`  Tournament Count: ${count}`);
        console.log(`  Swiss Impl:       ${swissImpl}`);
        console.log(`  Elimination Impl: ${elimImpl}`);
        console.log(`  Vault Impl:       ${vaultImpl}`);
        console.log(`  Game Contract:    ${game}`);
        console.log(`  Payment Token:    ${token}`);

        // Verify implementations match
        const swissMatch = swissImpl.toLowerCase() === ADDRESSES.SWISS_TOURNAMENT.toLowerCase();
        const elimMatch = elimImpl.toLowerCase() === ADDRESSES.SINGLE_ELIMINATION.toLowerCase();

        console.log(`\n  ✅ Swiss Implementation Match: ${swissMatch ? "YES" : "NO"}`);
        console.log(`  ✅ Elimination Implementation Match: ${elimMatch ? "YES" : "NO"}`);

        if (!swissMatch || !elimMatch) {
            console.log("\n  ⚠️ WARNING: Implementation addresses don't match expected!");
        }
    } catch (error: any) {
        console.log(`  ❌ Failed to read factory state: ${error.message}`);
        return;
    }

    // Test 2: Create a Free Swiss Tournament
    console.log("\n📋 TEST 2: Create Free Swiss Tournament\n");
    try {
        const now = Math.floor(Date.now() / 1000);
        const params = {
            tournamentType: 0, // Swiss
            name: "Test Swiss Tournament",
            description: "Testing tournament creation",
            maxPlayers: 8,
            registrationMode: 0, // Free
            entryFee: 0,
            startTime: now + 3600, // 1 hour from now
            endTime: now + 86400,  // 24 hours from now
            host: signer.address,
            gameAddress: ADDRESSES.TOURNAMENT_GAME,
            seedingMode: 0,
            whitelist: [],
            passcodeHash: ethers.ZeroHash,
            prizes: {
                firstPlaceBps: 5000,  // 50%
                secondPlaceBps: 3000, // 30%
                thirdPlaceBps: 1500,  // 15%
                fourthPlaceBps: 0,
                platformFeeBps: 500   // 5%
            },
            autoStart: false,
            minPlayers: 2,
            seedList: [],
            bracketSize: 8
        };

        console.log("  Sending createTournament transaction...");
        const tx = await factory.createTournament(params, 0, { value: 0 });
        console.log(`  TX Hash: ${tx.hash}`);

        const receipt = await tx.wait();
        console.log(`  ✅ Transaction confirmed in block ${receipt?.blockNumber}`);

        // Get new tournament count
        const newCount = await factory.tournamentCount();
        console.log(`  New Tournament Count: ${newCount}`);

        // Get tournament address
        const tournamentAddr = await factory.getTournamentAddress(newCount);
        const vaultAddr = await factory.getVaultAddress(newCount);
        console.log(`\n  🎯 Created Tournament: ${tournamentAddr}`);
        console.log(`  🏦 Tournament Vault:   ${vaultAddr}`);

    } catch (error: any) {
        console.log(`  ❌ Failed to create tournament: ${error.message}`);
        if (error.data) {
            console.log(`  Error data: ${error.data}`);
        }
    }

    console.log("\n" + "=".repeat(60));
    console.log("🧪 Testing Complete!\n");
}

main()
    .then(() => process.exit(0))
    .catch((error) => {
        console.error(error);
        process.exit(1);
    });
