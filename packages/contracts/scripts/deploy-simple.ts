import { ethers } from "hardhat";
import * as fs from "fs";

async function main() {
    const [deployer] = await ethers.getSigners();

    const results: string[] = [];
    const log = (msg: string) => {
        console.log(msg);
        results.push(msg);
    };

    log("============================================================");
    log("TOURNAMENT CONTRACTS DEPLOYMENT - BASE SEPOLIA");
    log("============================================================");
    log(`Deployer: ${deployer.address}`);
    log(`Balance: ${ethers.formatEther(await ethers.provider.getBalance(deployer.address))} ETH`);

    const USDC_ADDRESS = process.env.USDC_ADDRESS || "0x036CbD53842c5426634e7929541eC2318f3dCF7e";
    const FEE_COLLECTOR = process.env.FEE_COLLECTOR_ADDRESS || "0xE8D04D8645f74445F73c07E5a0fBC30B82b7c663";
    const ADMIN_ADDRESS = "0xE8D04D8645f74445F73c07E5a0fBC30B82b7c663";
    const SIGNER_ADDRESS = "0x3E91068E0B74960575c29fDe3af7cA26626327Fe";

    log(`USDC: ${USDC_ADDRESS}`);
    log(`Fee Collector: ${FEE_COLLECTOR}`);

    // Deploy contracts
    log("\n1. Deploying TournamentVault...");
    const TournamentVault = await ethers.getContractFactory("TournamentVault");
    const vaultImpl = await TournamentVault.deploy();
    await vaultImpl.waitForDeployment();
    const vaultAddr = await vaultImpl.getAddress();
    log(`TournamentVault: ${vaultAddr}`);

    log("\n2. Deploying SwissTournament...");
    const SwissTournament = await ethers.getContractFactory("SwissTournament");
    const swissImpl = await SwissTournament.deploy();
    await swissImpl.waitForDeployment();
    const swissAddr = await swissImpl.getAddress();
    log(`SwissTournament: ${swissAddr}`);

    log("\n3. Deploying SingleEliminationTournament...");
    const SingleElim = await ethers.getContractFactory("SingleEliminationTournament");
    const elimImpl = await SingleElim.deploy();
    await elimImpl.waitForDeployment();
    const elimAddr = await elimImpl.getAddress();
    log(`SingleEliminationTournament: ${elimAddr}`);

    log("\n4. Deploying TournamentGame...");
    const TournamentGame = await ethers.getContractFactory("TournamentGame");
    const game = await TournamentGame.deploy(ADMIN_ADDRESS, SIGNER_ADDRESS, FEE_COLLECTOR);
    await game.waitForDeployment();
    const gameAddr = await game.getAddress();
    log(`TournamentGame: ${gameAddr}`);

    log("\n5. Deploying TournamentFactory...");
    const TournamentFactory = await ethers.getContractFactory("TournamentFactory");
    const factory = await TournamentFactory.deploy(swissAddr, elimAddr, vaultAddr, USDC_ADDRESS, FEE_COLLECTOR, gameAddr);
    await factory.waitForDeployment();
    const factoryAddr = await factory.getAddress();
    log(`TournamentFactory: ${factoryAddr}`);

    log("\n============================================================");
    log("DEPLOYMENT COMPLETE - SAVE THESE ADDRESSES:");
    log("============================================================");
    log(`TOURNAMENT_VAULT_IMPL=${vaultAddr}`);
    log(`SWISS_TOURNAMENT_IMPL=${swissAddr}`);
    log(`SINGLE_ELIM_IMPL=${elimAddr}`);
    log(`TOURNAMENT_GAME=${gameAddr}`);
    log(`TOURNAMENT_FACTORY=${factoryAddr}`);

    // Save to file
    fs.writeFileSync("deployed-addresses.txt", results.join("\n"));
    log("\nAddresses saved to deployed-addresses.txt");
}

main().then(() => process.exit(0)).catch(e => { console.error(e); process.exit(1); });
