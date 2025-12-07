import { ethers } from "hardhat";
import * as fs from "fs";

async function main() {
    const [deployer] = await ethers.getSigners();

    const addresses: Record<string, string> = {};

    console.log("Starting deployment...");
    console.log("Deployer:", deployer.address);

    const USDC_ADDRESS = "0x036CbD53842c5426634e7929541eC2318f3dCF7e";
    const FEE_COLLECTOR = "0xE8D04D8645f74445F73c07E5a0fBC30B82b7c663";
    const ADMIN_ADDRESS = "0xE8D04D8645f74445F73c07E5a0fBC30B82b7c663";
    const SIGNER_ADDRESS = "0x3E91068E0B74960575c29fDe3af7cA26626327Fe";

    // 1. TournamentVault
    console.log("Deploying TournamentVault...");
    const TournamentVault = await ethers.getContractFactory("TournamentVault");
    const vaultImpl = await TournamentVault.deploy();
    await vaultImpl.waitForDeployment();
    addresses.TOURNAMENT_VAULT_IMPL = await vaultImpl.getAddress();
    console.log("Done:", addresses.TOURNAMENT_VAULT_IMPL);

    // 2. SwissTournament
    console.log("Deploying SwissTournament...");
    const SwissTournament = await ethers.getContractFactory("SwissTournament");
    const swissImpl = await SwissTournament.deploy();
    await swissImpl.waitForDeployment();
    addresses.SWISS_TOURNAMENT_IMPL = await swissImpl.getAddress();
    console.log("Done:", addresses.SWISS_TOURNAMENT_IMPL);

    // 3. SingleEliminationTournament
    console.log("Deploying SingleEliminationTournament...");
    const SingleElim = await ethers.getContractFactory("SingleEliminationTournament");
    const elimImpl = await SingleElim.deploy();
    await elimImpl.waitForDeployment();
    addresses.SINGLE_ELIM_IMPL = await elimImpl.getAddress();
    console.log("Done:", addresses.SINGLE_ELIM_IMPL);

    // 4. TournamentGame
    console.log("Deploying TournamentGame...");
    const TournamentGame = await ethers.getContractFactory("TournamentGame");
    const game = await TournamentGame.deploy(ADMIN_ADDRESS, SIGNER_ADDRESS, FEE_COLLECTOR);
    await game.waitForDeployment();
    addresses.TOURNAMENT_GAME = await game.getAddress();
    console.log("Done:", addresses.TOURNAMENT_GAME);

    // 5. TournamentFactory
    console.log("Deploying TournamentFactory...");
    const TournamentFactory = await ethers.getContractFactory("TournamentFactory");
    const factory = await TournamentFactory.deploy(
        addresses.SWISS_TOURNAMENT_IMPL,
        addresses.SINGLE_ELIM_IMPL,
        addresses.TOURNAMENT_VAULT_IMPL,
        USDC_ADDRESS,
        FEE_COLLECTOR,
        addresses.TOURNAMENT_GAME
    );
    await factory.waitForDeployment();
    addresses.TOURNAMENT_FACTORY = await factory.getAddress();
    console.log("Done:", addresses.TOURNAMENT_FACTORY);

    // Save as JSON
    fs.writeFileSync("deployed.json", JSON.stringify(addresses, null, 2));
    console.log("COMPLETE! Check deployed.json");
}

main().then(() => process.exit(0)).catch(e => { console.error(e); process.exit(1); });
