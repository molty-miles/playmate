import { ethers } from "hardhat";

/**
 * Full test - create a tournament on the new deployment
 */

const DEPLOYED = {
    FACTORY: "0xEb438cA0713759871f3794712Eac024DFF09c178",
    GAME: "0xee15DF0af2FBC973e8Aa842360ee0cef13aB866c",
    VAULT: "0x54A8eBa75C3c1D7EAc81Be73e62E8d2cA3E1bdb0",
    SWISS: "0xb156279568e87c9e45da215493d3cb74a7b7c778",
    ELIM: "0x6c7f27eb0d86fcc905c957eb734cfb77561ba5e5",
    USDC: "0x036CbD53842c5426634e7929541eC2318f3dCF7e"
};

const FACTORY_ABI = [
    "function tournamentCount() view returns (uint256)",
    "function getTournamentAddress(uint256) view returns (address)",
    "function getVaultAddress(uint256) view returns (address)",
    "function createTournament(tuple(uint8 tournamentType, string name, string description, uint256 maxPlayers, uint8 registrationMode, uint256 entryFee, uint256 startTime, uint256 endTime, address host, address gameAddress, uint8 seedingMode, address[] whitelist, bytes32 passcodeHash, tuple(uint256 firstPlaceBps, uint256 secondPlaceBps, uint256 thirdPlaceBps, uint256 fourthPlaceBps, uint256 platformFeeBps) prizes, bool autoStart, uint256 minPlayers, address[] seedList, uint256 bracketSize) params, uint256 initialPrizePool) payable returns (uint256)"
];

async function main() {
    const [signer] = await ethers.getSigners();
    console.log("=== TOURNAMENT CREATION TEST ===");
    console.log("Signer:", signer.address);
    console.log("Balance:", ethers.formatEther(await ethers.provider.getBalance(signer.address)), "ETH");

    const factory = new ethers.Contract(DEPLOYED.FACTORY, FACTORY_ABI, signer);

    // Check current count
    const countBefore = await factory.tournamentCount();
    console.log("\nTournament count before:", countBefore.toString());

    // Create tournament params
    const params = {
        tournamentType: 0, // Swiss
        name: "Test Swiss Tournament",
        description: "Testing deployment",
        maxPlayers: 4,
        registrationMode: 0, // Free
        entryFee: 0,
        startTime: Math.floor(Date.now() / 1000) + 3600,
        endTime: Math.floor(Date.now() / 1000) + 86400,
        host: signer.address,
        gameAddress: DEPLOYED.GAME,
        seedingMode: 0,
        whitelist: [],
        passcodeHash: ethers.ZeroHash,
        prizes: {
            firstPlaceBps: 6000,
            secondPlaceBps: 2000,
            thirdPlaceBps: 1000,
            fourthPlaceBps: 0,
            platformFeeBps: 1000
        },
        autoStart: false,
        minPlayers: 2,
        seedList: [],
        bracketSize: 4
    };

    console.log("\nCreating tournament...");
    try {
        const tx = await factory.createTournament(params, 0);
        console.log("TX hash:", tx.hash);

        const receipt = await tx.wait();
        console.log("Gas used:", receipt.gasUsed.toString());

        const countAfter = await factory.tournamentCount();
        console.log("Tournament count after:", countAfter.toString());

        const tournamentAddr = await factory.getTournamentAddress(countAfter);
        const vaultAddr = await factory.getVaultAddress(countAfter);

        console.log("\n✅ SUCCESS!");
        console.log("New Tournament:", tournamentAddr);
        console.log("Vault:", vaultAddr);

    } catch (e: any) {
        console.log("❌ Failed:", e.message);
        if (e.data) console.log("Error data:", e.data);
    }
}

main().then(() => process.exit(0)).catch(e => { console.error(e); process.exit(1); });
