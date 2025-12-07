import { ethers } from "hardhat";

/**
 * Simple test with raw ABI to avoid compilation mismatch
 */

const FACTORY_ADDRESS = "0xEb438cA0713759871f3794712Eac024DFF09c178";

const FACTORY_ABI = [
    "function tournamentCount() view returns (uint256)",
    "function swissImplementation() view returns (address)",
    "function eliminationImplementation() view returns (address)",
    "function vaultImplementation() view returns (address)",
    "function paymentToken() view returns (address)",
    "function feeCollector() view returns (address)",
    "function tournamentGame() view returns (address)"
];

async function main() {
    const [signer] = await ethers.getSigners();
    console.log("Testing Factory at:", FACTORY_ADDRESS);
    console.log("Signer:", signer.address);

    const factory = new ethers.Contract(FACTORY_ADDRESS, FACTORY_ABI, signer);

    console.log("\n--- Factory State ---");

    try {
        const count = await factory.tournamentCount();
        console.log("Tournament Count:", count.toString());
    } catch (e: any) {
        console.log("tournamentCount error:", e.message);
    }

    try {
        const swiss = await factory.swissImplementation();
        console.log("Swiss Impl:", swiss);
    } catch (e: any) {
        console.log("swissImpl error:", e.message);
    }

    try {
        const elim = await factory.eliminationImplementation();
        console.log("Elim Impl:", elim);
    } catch (e: any) {
        console.log("elimImpl error:", e.message);
    }

    try {
        const vault = await factory.vaultImplementation();
        console.log("Vault Impl:", vault);
    } catch (e: any) {
        console.log("vaultImpl error:", e.message);
    }

    try {
        const token = await factory.paymentToken();
        console.log("Payment Token:", token);
    } catch (e: any) {
        console.log("paymentToken error:", e.message);
    }

    try {
        const fee = await factory.feeCollector();
        console.log("Fee Collector:", fee);
    } catch (e: any) {
        console.log("feeCollector error:", e.message);
    }

    try {
        const game = await factory.tournamentGame();
        console.log("Tournament Game:", game);
    } catch (e: any) {
        console.log("tournamentGame error:", e.message);
    }

    console.log("\n--- Test Complete ---");
}

main().then(() => process.exit(0)).catch(e => { console.error(e); process.exit(1); });
