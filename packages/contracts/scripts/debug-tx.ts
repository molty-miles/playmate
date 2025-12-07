import { ethers } from "hardhat";

/**
 * Debug script - Check transaction receipt and factory state
 */
async function main() {
    console.log("🔍 Debug: Checking Transaction and Factory State\n");

    const [signer] = await ethers.getSigners();
    const provider = ethers.provider;

    // Check the transaction
    const txHash = "0xd03e028099dd8ac93141b4d13444985e5eb66ff790059b5cf3b996cddfa0e25d";
    console.log(`Checking TX: ${txHash}\n`);

    try {
        const receipt = await provider.getTransactionReceipt(txHash);
        if (receipt) {
            console.log(`Status: ${receipt.status === 1 ? "✅ SUCCESS" : "❌ FAILED"}`);
            console.log(`Block: ${receipt.blockNumber}`);
            console.log(`Gas Used: ${receipt.gasUsed.toString()}`);
            console.log(`Logs Count: ${receipt.logs.length}`);

            if (receipt.logs.length > 0) {
                console.log("\nLogs:");
                receipt.logs.forEach((log, i) => {
                    console.log(`  Log ${i}: ${log.address}`);
                    console.log(`    Topics: ${log.topics.length}`);
                });
            }
        } else {
            console.log("Receipt not found - TX may be pending");
        }
    } catch (e: any) {
        console.log(`Error getting receipt: ${e.message}`);
    }

    // Check factory count
    const FACTORY = "0xB261656771530bcD9f1Ea87937fD6E0bF4Ea7D59";
    const factory = await ethers.getContractAt("TournamentFactory", FACTORY);

    console.log("\nFactory State:");
    const count = await factory.tournamentCount();
    console.log(`  Tournament Count: ${count}`);

    if (count > 0) {
        const addr = await factory.getTournamentAddress(count);
        console.log(`  Last Tournament: ${addr}`);
    }
}

main().catch(console.error);
