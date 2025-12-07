import { ethers } from "hardhat";

/**
 * Update TournamentFactory to use new backend oracle wallet address
 * 
 * This script calls updateImplementations() to change tournamentGame
 * from a contract address to a wallet address (EOA) for backend signing.
 */

// Current deployed addresses (from deployed-addresses.txt)
const FACTORY_ADDRESS = "0xB261656771530bcD9f1Ea87937fD6E0bF4Ea7D59";
const SWISS_IMPL = "0x1F7a54439d5b0335A9bEa47f77bad92fB8450A5c";
const ELIMINATION_IMPL = "0x14350a838D0630e3496eF7856bf5165E2B404B40";
const VAULT_IMPL = "0x54A8eBa75C3c1D7EAc81Be73e62E8d2cA3E1bdb0";

// NEW: Backend oracle wallet address (EOA, not contract)
const NEW_ORACLE_ADDRESS = "0x3E91068E0B74960575c29fDe3af7cA26626327Fe";

// Minimal ABI for updateImplementations
const FACTORY_ABI = [
    "function updateImplementations(address _swiss, address _elim, address _vault, address _game) external",
    "function tournamentGame() external view returns (address)"
];

async function main() {
    console.log("=== Update TournamentFactory Oracle Address ===\n");

    const [signer] = await ethers.getSigners();
    console.log("Using signer:", signer.address);

    const factory = new ethers.Contract(FACTORY_ADDRESS, FACTORY_ABI, signer);

    // Read current tournamentGame
    const currentGame = await factory.tournamentGame();

    console.log("Factory Address:", FACTORY_ADDRESS);
    console.log("Current tournamentGame:", currentGame);
    console.log("New tournamentGame:", NEW_ORACLE_ADDRESS);
    console.log("\nImplementations (unchanged):");
    console.log("  Swiss:", SWISS_IMPL);
    console.log("  Elimination:", ELIMINATION_IMPL);
    console.log("  Vault:", VAULT_IMPL);
    console.log("\n");

    if (currentGame.toLowerCase() === NEW_ORACLE_ADDRESS.toLowerCase()) {
        console.log("✅ Already using the correct oracle address!");
        return;
    }

    console.log("Updating factory...");

    const tx = await factory.updateImplementations(
        SWISS_IMPL,
        ELIMINATION_IMPL,
        VAULT_IMPL,
        NEW_ORACLE_ADDRESS
    );

    console.log("Transaction hash:", tx.hash);
    console.log("Waiting for confirmation...");

    const receipt = await tx.wait();

    if (receipt.status === 1) {
        console.log("\n✅ Factory updated successfully!");
        console.log("Block:", receipt.blockNumber);

        // Verify the change
        const newGame = await factory.tournamentGame();
        console.log("\nVerification - New tournamentGame:", newGame);
    } else {
        console.log("\n❌ Transaction failed!");
    }
}

main()
    .then(() => process.exit(0))
    .catch((error) => {
        console.error(error);
        process.exit(1);
    });
