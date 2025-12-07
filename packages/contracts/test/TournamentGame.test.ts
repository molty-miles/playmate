import { expect } from "chai";
import { ethers } from "hardhat";
import { loadFixture } from "@nomicfoundation/hardhat-network-helpers";

describe("TournamentGame", function () {
    async function deployGameFixture() {
        const [admin, signer, relayer, player1, player2] = await ethers.getSigners();

        const TournamentGame = await ethers.getContractFactory("TournamentGame");
        const tournamentGame = await TournamentGame.deploy(admin.address, signer.address, relayer.address);
        await tournamentGame.waitForDeployment();

        const MockTournament = await ethers.getContractFactory("MockTournament");
        const mockTournament = await MockTournament.deploy();
        await mockTournament.waitForDeployment();

        return {
            tournamentGame,
            mockTournament,
            admin,
            signer,
            relayer,
            player1,
            player2
        };
    }

    describe("Result Reporting", function () {
        it("Should report result with valid signature", async function () {
            const { tournamentGame, mockTournament, signer, player1 } = await loadFixture(deployGameFixture);

            const gameId = ethers.keccak256(ethers.toUtf8Bytes("game1"));
            const tournamentAddress = await mockTournament.getAddress();
            const winner = player1.address;
            const deadline = Math.floor(Date.now() / 1000) + 3600;

            // EIP-712 Signature
            const domain = {
                name: "CheckersTournamentGame",
                version: "1",
                chainId: (await ethers.provider.getNetwork()).chainId,
                verifyingContract: await tournamentGame.getAddress()
            };

            const types = {
                GameResult: [
                    { name: "gameId", type: "bytes32" },
                    { name: "tournament", type: "address" },
                    { name: "winner", type: "address" },
                    { name: "deadline", type: "uint256" }
                ]
            };

            const value = {
                gameId,
                tournament: tournamentAddress,
                winner,
                deadline
            };

            const signature = await signer.signTypedData(domain, types, value);

            await expect(tournamentGame.reportResult(gameId, tournamentAddress, winner, deadline, signature))
                .to.emit(tournamentGame, "GameResultReported")
                .withArgs(gameId, tournamentAddress, winner)
                .and.to.emit(mockTournament, "MatchResultReported")
                .withArgs(gameId, winner);
        });

        it("Should fail with invalid signature", async function () {
            const { tournamentGame, mockTournament, player1, player2 } = await loadFixture(deployGameFixture);

            const gameId = ethers.keccak256(ethers.toUtf8Bytes("game1"));
            const tournamentAddress = await mockTournament.getAddress();
            const winner = player1.address;
            const deadline = Math.floor(Date.now() / 1000) + 3600;

            // Sign with wrong signer (player2 instead of signer)
            const domain = {
                name: "CheckersTournamentGame",
                version: "1",
                chainId: (await ethers.provider.getNetwork()).chainId,
                verifyingContract: await tournamentGame.getAddress()
            };

            const types = {
                GameResult: [
                    { name: "gameId", type: "bytes32" },
                    { name: "tournament", type: "address" },
                    { name: "winner", type: "address" },
                    { name: "deadline", type: "uint256" }
                ]
            };

            const value = {
                gameId,
                tournament: tournamentAddress,
                winner,
                deadline
            };

            const signature = await player2.signTypedData(domain, types, value);

            await expect(tournamentGame.reportResult(gameId, tournamentAddress, winner, deadline, signature))
                .to.be.revertedWithCustomError(tournamentGame, "InvalidSignature");
        });

        it("Should fail if replay attack", async function () {
            const { tournamentGame, mockTournament, signer, player1 } = await loadFixture(deployGameFixture);

            const gameId = ethers.keccak256(ethers.toUtf8Bytes("game1"));
            const tournamentAddress = await mockTournament.getAddress();
            const winner = player1.address;
            const deadline = Math.floor(Date.now() / 1000) + 3600;

            const domain = {
                name: "CheckersTournamentGame",
                version: "1",
                chainId: (await ethers.provider.getNetwork()).chainId,
                verifyingContract: await tournamentGame.getAddress()
            };

            const types = {
                GameResult: [
                    { name: "gameId", type: "bytes32" },
                    { name: "tournament", type: "address" },
                    { name: "winner", type: "address" },
                    { name: "deadline", type: "uint256" }
                ]
            };

            const value = {
                gameId,
                tournament: tournamentAddress,
                winner,
                deadline
            };

            const signature = await signer.signTypedData(domain, types, value);

            await tournamentGame.reportResult(gameId, tournamentAddress, winner, deadline, signature);

            await expect(tournamentGame.reportResult(gameId, tournamentAddress, winner, deadline, signature))
                .to.be.revertedWithCustomError(tournamentGame, "GameAlreadyCompleted");
        });
    });
});
