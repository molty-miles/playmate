import { ethers } from "hardhat";

/**
 * Simple diagnostic script to check if contracts are deployed
 */

const ADDRESSES = {
    FACTORY: "0xfa63cac0ab20420faf5f810046264cff587cdd9c",
    GAME: "0xa626dcc26e0740d06121db2134ed1615e8d33438",
    VAULT: "0x9dd36e2162e8e1f7212be2185e4a2f077ff35c65",
    SWISS: "0xb156279568e87c9e45da215493d3cb74a7b7c778",
    ELIM: "0x6c7f27eb0d86fcc905c957eb734cfb77561ba5e5"
};

async function main() {
    console.log("Checking deployed contract bytecode...\n");

    for (const [name, addr] of Object.entries(ADDRESSES)) {
        const code = await ethers.provider.getCode(addr);
        const hasCode = code !== "0x" && code.length > 2;
        console.log(`${name}: ${addr}`);
        console.log(`   Has bytecode: ${hasCode ? "✅ YES" : "❌ NO"} (${code.length} chars)`);
    }
}

main().then(() => process.exit(0)).catch(e => { console.error(e); process.exit(1); });
