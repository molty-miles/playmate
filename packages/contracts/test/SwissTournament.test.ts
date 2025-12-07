import { expect } from "chai";
import { ethers } from "hardhat";
import { loadFixture } from "@nomicfoundation/hardhat-network-helpers";

describe("SwissTournament", function () {
    async function deployTournamentFixture() {
        const [owner, player1, player2, player3, player4, host, gameAddress, feeCollector] = await ethers.getSigners();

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

        // Create a tournament
        const startTime = Math.floor(Date.now() / 1000) + 3600; // 1 hour from now
        const entryFee = ethers.parseUnits("10", 6);

        const config = {
            tournamentType: 0, // Swiss
            name: "Test Tournament",
            description: "A test tournament",
            maxPlayers: 4,
            registrationMode: 1, // Paid
            entryFee: entryFee,
            startTime: startTime,
            endTime: startTime + 7200,
            host: host.address,
            gameAddress: gameAddress.address, // This will be overridden by Factory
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
            minPlayers: 2,
            seedList: [],
            bracketSize: 4
        };

        const tx = await tournamentFactory.createTournament(config, 0);
        const receipt = await tx.wait();

        // Get the tournament address from the event
        const filter = tournamentFactory.filters.TournamentCreated;
        const events = await tournamentFactory.queryFilter(filter, receipt?.blockNumber);
        const tournamentAddress = events[0].args[1];

        const tournament = await ethers.getContractAt("SwissTournament", tournamentAddress);

        // Mint tokens to players
        await paymentToken.mint(player1.address, ethers.parseUnits("100", 6));
        await paymentToken.mint(player2.address, ethers.parseUnits("100", 6));
        await paymentToken.mint(player3.address, ethers.parseUnits("100", 6));
        await paymentToken.mint(player4.address, ethers.parseUnits("100", 6));

        // Approve tokens
        await paymentToken.connect(player1).approve(tournamentAddress, ethers.MaxUint256);
        await paymentToken.connect(player2).approve(tournamentAddress, ethers.MaxUint256);
        await paymentToken.connect(player3).approve(tournamentAddress, ethers.MaxUint256);
        await paymentToken.connect(player4).approve(tournamentAddress, ethers.MaxUint256);

        return {
            tournament,
            paymentToken,
            owner,
            player1,
            player2,
            player3,
            player4,
            host,
            gameAddress,
            feeCollector,
            entryFee,
            startTime
        };
    }

    describe("Registration", function () {
        it("Should allow players to register", async function () {
            const { tournament, player1 } = await loadFixture(deployTournamentFixture);

            // Note: Updated event now includes timestamp
            const tx = await tournament.connect(player1)["registerPlayer()"]();
            await expect(tx).to.emit(tournament, "PlayerRegistered");

            const playerInfo = await tournament.players(player1.address);
            expect(playerInfo.registered).to.be.true;
        });

        it("Should fail if player already registered", async function () {
            const { tournament, player1 } = await loadFixture(deployTournamentFixture);

            await tournament.connect(player1)["registerPlayer()"]();

            // Now uses custom error
            await expect(tournament.connect(player1)["registerPlayer()"]())
                .to.be.revertedWithCustomError(tournament, "AlreadyRegistered");
        });
    });

    describe("Tournament Flow", function () {
        it("Should start tournament when conditions met", async function () {
            const { tournament, player1, player2, host } = await loadFixture(deployTournamentFixture);

            await tournament.connect(player1)["registerPlayer()"]();
            await tournament.connect(player2)["registerPlayer()"]();

            // Increase time
            await ethers.provider.send("evm_increaseTime", [3601]);
            await ethers.provider.send("evm_mine", []);

            await expect(tournament.connect(host).startTournament())
                .to.emit(tournament, "TournamentStarted");

            const state = await tournament.state();
            expect(state).to.equal(1n); // Active
        });
    });
});
