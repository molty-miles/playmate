import { ethers } from "hardhat";

/**
 * Test script to verify deployed tournament contracts are working
 * Run: npx hardhat run scripts/test-deployment.ts --network baseSepolia
 */

// Deployed contract addresses
const DEPLOYED = {
    TOURNAMENT_VAULT: "0x9dd36e2162e8e1f7212be2185e4a2f077ff35c65",
    SWISS_TOURNAMENT: "0xb156279568e87c9e45da215493d3cb74a7b7c778",
    SINGLE_ELIM: "0x6c7f27eb0d86fcc905c957eb734cfb77561ba5e5",
    TOURNAMENT_GAME: "0xa626dcc26e0740d06121db2134ed1615e8d33438",
    TOURNAMENT_FACTORY: "0xfa63cac0ab20420faf5f810046264cff587cdd9c",
    USDC: "0x036CbD53842c5426634e7929541eC2318f3dCF7e"
};

async function main() {
    const [signer] = await ethers.getSigners();

    console.log("=".repeat(60));
    console.log("TESTING DEPLOYED TOURNAMENT CONTRACTS");
    console.log("=".repeat(60));
    console.log("Tester:", signer.address);
    console.log("Balance:", ethers.formatEther(await ethers.provider.getBalance(signer.address)), "ETH");

    // Test 1: Check Factory is deployed
    console.log("\n1️⃣ Testing TournamentFactory...");
    const factory = await ethers.getContractAt("TournamentFactory", DEPLOYED.TOURNAMENT_FACTORY);

    try {
        const tournamentCount = await factory.tournamentCount();
        console.log("   ✅ Factory accessible");
        console.log("   Tournament count:", tournamentCount.toString());
    } catch (e: any) {
        console.log("   ❌ Factory error:", e.message);
        return;
    }

    // Test 2: Check TournamentGame
    console.log("\n2️⃣ Testing TournamentGame...");
    const game = await ethers.getContractAt("TournamentGame", DEPLOYED.TOURNAMENT_GAME);

    try {
        const admin = await game.hasRole(await game.DEFAULT_ADMIN_ROLE(), "0xE8D04D8645f74445F73c07E5a0fBC30B82b7c663");
        console.log("   ✅ TournamentGame accessible");
        console.log("   Admin role set:", admin);
    } catch (e: any) {
        console.log("   ❌ TournamentGame error:", e.message);
    }

    // Test 3: Try to create a tournament
    console.log("\n3️⃣ Testing Tournament Creation...");

    const config = {
        tournamentType: 0, // Swiss
        name: "Test Tournament",
        description: "Testing deployment",
        maxPlayers: 4,
        registrationMode: 0, // Free entry
        entryFee: 0n,
        startTime: BigInt(Math.floor(Date.now() / 1000) + 3600), // 1 hour from now
        endTime: BigInt(Math.floor(Date.now() / 1000) + 86400), // 24 hours from now
        host: signer.address,
        gameAddress: DEPLOYED.TOURNAMENT_GAME,
        seedingMode: 0,
        whitelist: [],
        passcodeHash: ethers.ZeroHash,
        prizes: {
            firstPlaceBps: 6000n,
            secondPlaceBps: 2000n,
            thirdPlaceBps: 1000n,
            fourthPlaceBps: 0n,
            platformFeeBps: 1000n
        },
        autoStart: false,
        minPlayers: 2n,
        seedList: [],
        bracketSize: 4n
    };

    try {
        console.log("   Creating tournament...");
        const tx = await factory.createTournament(config, 0);
        console.log("   TX sent:", tx.hash);

        const receipt = await tx.wait();
        console.log("   ✅ Tournament created!");
        console.log("   Gas used:", receipt?.gasUsed.toString());

        // Get new tournament count
        const newCount = await factory.tournamentCount();
        console.log("   New tournament count:", newCount.toString());

        // Get the tournament address
        const tournamentAddr = await factory.getTournamentAddress(newCount);
        console.log("   New tournament address:", tournamentAddr);

    } catch (e: any) {
        console.log("   ❌ Tournament creation failed:", e.message);
        if (e.data) {
            console.log("   Error data:", e.data);
        }
    }

    console.log("\n" + "=".repeat(60));
    console.log("TEST COMPLETE");
    console.log("=".repeat(60));
}

main()
    .then(() => process.exit(0))
    .catch((error) => {
        console.error(error);
        process.exit(1);
    });
