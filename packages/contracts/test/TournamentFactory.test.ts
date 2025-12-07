import { expect } from "chai";
import { ethers } from "hardhat";
import { loadFixture } from "@nomicfoundation/hardhat-network-helpers";

describe("TournamentFactory", function () {
    async function deployFactoryFixture() {
        const [owner, otherAccount, feeCollector, host, gameAddress] = await ethers.getSigners();

        // Deploy MockERC20
        const MockERC20 = await ethers.getContractFactory("MockERC20");
        const paymentToken = await MockERC20.deploy("USD Coin", "USDC", 6);
        await paymentToken.waitForDeployment();

        // Deploy Implementations
        const SwissTournament = await ethers.getContractFactory("SwissTournament");
        const swissTournamentImpl = await SwissTournament.deploy();
        await swissTournamentImpl.waitForDeployment();

        const SingleEliminationTournament = await ethers.getContractFactory("SingleEliminationTournament");
        const eliminationImpl = await SingleEliminationTournament.deploy();
        await eliminationImpl.waitForDeployment();

        const TournamentVault = await ethers.getContractFactory("TournamentVault");
        const vaultImpl = await TournamentVault.deploy();
        await vaultImpl.waitForDeployment();

        const TournamentGame = await ethers.getContractFactory("TournamentGame");
        const tournamentGame = await TournamentGame.deploy(owner.address, owner.address, owner.address);
        await tournamentGame.waitForDeployment();

        // Deploy TournamentFactory
        const TournamentFactory = await ethers.getContractFactory("TournamentFactory");
        const tournamentFactory = await TournamentFactory.deploy(
            await swissTournamentImpl.getAddress(),
            await eliminationImpl.getAddress(),
            await vaultImpl.getAddress(),
            await paymentToken.getAddress(),
            feeCollector.address,
            await tournamentGame.getAddress()
        );
        await tournamentFactory.waitForDeployment();

        return {
            tournamentFactory,
            swissTournamentImpl,
            eliminationImpl,
            vaultImpl,
            tournamentGame,
            paymentToken,
            owner,
            otherAccount,
            feeCollector,
            host,
            gameAddress
        };
    }

    describe("Deployment", function () {
        it("Should set the right owner", async function () {
            const { tournamentFactory, owner } = await loadFixture(deployFactoryFixture);
            expect(await tournamentFactory.hasRole(await tournamentFactory.DEFAULT_ADMIN_ROLE(), owner.address)).to.be.true;
        });

        it("Should set the right implementations", async function () {
            const { tournamentFactory, swissTournamentImpl, eliminationImpl, vaultImpl } = await loadFixture(deployFactoryFixture);
            expect(await tournamentFactory.swissImplementation()).to.equal(await swissTournamentImpl.getAddress());
            expect(await tournamentFactory.eliminationImplementation()).to.equal(await eliminationImpl.getAddress());
            expect(await tournamentFactory.vaultImplementation()).to.equal(await vaultImpl.getAddress());
        });
    });

    describe("Tournament Creation", function () {
        it("Should create a new tournament", async function () {
            const { tournamentFactory, paymentToken, host, gameAddress } = await loadFixture(deployFactoryFixture);

            const config = {
                tournamentType: 0, // Swiss
                name: "Test Tournament",
                description: "A test tournament",
                maxPlayers: 8,
                registrationMode: 1, // Paid
                entryFee: ethers.parseUnits("10", 6), // 10 USDC
                startTime: Math.floor(Date.now() / 1000) + 3600,
                endTime: Math.floor(Date.now() / 1000) + 7200,
                host: host.address,
                gameAddress: gameAddress.address,
                seedingMode: 0,
                whitelist: [],
                passcodeHash: ethers.ZeroHash,
                prizes: {
                    firstPlaceBps: 5000,
                    secondPlaceBps: 3000,
                    thirdPlaceBps: 1000,
                    fourthPlaceBps: 0,
                    platformFeeBps: 1000
                },
                autoStart: false,
                minPlayers: 4,
                seedList: [],
                bracketSize: 8
            };

            await expect(tournamentFactory.createTournament(config, 0))
                .to.emit(tournamentFactory, "TournamentCreated");

            expect(await tournamentFactory.tournamentCount()).to.equal(1);
        });
    });
});
