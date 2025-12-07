import { ethers } from "ethers";
import { createPublicClient, http, type Address } from "viem";
import { baseSepolia } from "viem/chains";
import { createLogger } from "../utils/logger";
import { db } from "../db";
import { tournament_nonces, type TournamentNonce } from "../db/schema";
import { eq, and } from "drizzle-orm";

const logger = createLogger("TournamentSignatureService");

/**
 * Tournament Signature Service
 * Handles EIP-712 signature generation for tournament match results
 * 
 * ARCHITECTURE:
 * - Pairings are handled entirely off-chain by TournamentManagerService
 * - Only match results are submitted on-chain via GAME_ORACLE_ROLE
 * - This service signs match results for the backend oracle
 * 
 * Required Environment Variables:
 * - BACKEND_ORACLE_PRIVATE_KEY: Private key for signing match results
 * - CHAIN_ID: Blockchain network ID
 * - RPC_URL: RPC endpoint URL
 * 
 * IMPORTANT: The backend oracle address (derived from BACKEND_ORACLE_PRIVATE_KEY)
 * must be passed as the gameAddress when creating tournaments to be granted GAME_ORACLE_ROLE.
 */

// EIP-712 Domain
interface EIP712Domain {
    name: string;
    version: string;
    chainId: number;
    verifyingContract: string;
}

// Single match result
export interface MatchResultData {
    tournamentId: bigint;
    matchIndex: number;
    result: number; // 1=A wins, 2=B wins, 3=draw
    nonce: number;
    deadline: number;
}

// Batch match results
export interface BatchMatchResultData {
    tournamentId: bigint;
    matchIndices: number[];
    results: number[];
    nonce: number;
    deadline: number;
}

// Contract ABI for nonce reading
const NONCE_ABI = [
    {
        inputs: [{ name: "signer", type: "address" }],
        name: "getNonce",
        outputs: [{ name: "", type: "uint256" }],
        stateMutability: "view",
        type: "function"
    }
] as const;

export class TournamentSignatureService {
    private oracleWallet: ethers.Wallet;
    private chainId: number;
    private publicClient: ReturnType<typeof createPublicClient>;

    // In-memory cache for oracle nonces (backed by database)
    private oracleNonces: Map<string, number> = new Map();

    constructor() {
        const oraclePrivateKey = process.env.BACKEND_ORACLE_PRIVATE_KEY;
        const chainId = process.env.CHAIN_ID;
        const rpcUrl = process.env.RPC_URL;

        if (!oraclePrivateKey) {
            throw new Error("BACKEND_ORACLE_PRIVATE_KEY not set in environment");
        }
        if (!chainId) {
            throw new Error("CHAIN_ID not set in environment");
        }
        if (!rpcUrl) {
            throw new Error("RPC_URL not set in environment");
        }

        this.oracleWallet = new ethers.Wallet(oraclePrivateKey);
        this.chainId = parseInt(chainId);

        this.publicClient = createPublicClient({
            chain: baseSepolia,
            transport: http(rpcUrl),
        }) as any;

        logger.info(`Tournament signature service initialized`);
        logger.info(`Backend oracle address: ${this.oracleWallet.address}`);
        logger.info(`IMPORTANT: Pass this address as gameAddress when creating tournaments to grant GAME_ORACLE_ROLE`);
    }

    /**
     * Sync oracle nonce from chain on startup
     * Call this when the service starts or when a tournament is accessed
     */
    async syncNonceFromChain(tournamentAddress: string): Promise<void> {
        try {
            // Read oracle nonce from chain
            const oracleNonce = await this.publicClient.readContract({
                address: tournamentAddress as Address,
                abi: NONCE_ABI,
                functionName: "getNonce",
                args: [this.oracleWallet.address as Address],
            });

            // Update memory cache
            this.oracleNonces.set(tournamentAddress, Number(oracleNonce));

            // Persist to database
            await this.persistNonce(tournamentAddress, this.oracleWallet.address, Number(oracleNonce), "oracle");

            logger.info(`Synced oracle nonce from chain for ${tournamentAddress}: ${oracleNonce}`);
        } catch (error) {
            logger.error(`Failed to sync nonces from chain for ${tournamentAddress}:`, error);
            // Fallback to database
            await this.loadNoncesFromDatabase(tournamentAddress);
        }
    }

    /**
     * Load oracle nonces from database on startup
     */
    async loadNoncesFromDatabase(tournamentAddress: string): Promise<void> {
        try {
            const records = await db
                .select()
                .from(tournament_nonces)
                .where(eq(tournament_nonces.tournament_address, tournamentAddress));

            for (const record of records) {
                if (record.role === "oracle") {
                    this.oracleNonces.set(tournamentAddress, record.nonce);
                }
            }

            logger.info(`Loaded nonces from DB for ${tournamentAddress}`);
        } catch (error) {
            logger.warn(`No nonces in DB for ${tournamentAddress}, starting from 0`);
        }
    }

    /**
     * H-01 FIX: Persist nonce to database
     */
    private async persistNonce(
        tournamentAddress: string,
        signerAddress: string,
        nonce: number,
        role: "pairing" | "oracle"
    ): Promise<void> {
        try {
            await db
                .insert(tournament_nonces)
                .values({
                    tournament_address: tournamentAddress,
                    signer_address: signerAddress,
                    nonce,
                    role,
                })
                .onConflictDoUpdate({
                    target: [tournament_nonces.tournament_address, tournament_nonces.signer_address],
                    set: { nonce, updated_at: new Date() },
                });
        } catch (error) {
            logger.error(`Failed to persist nonce for ${signerAddress}:`, error);
        }
    }


    /**
     * Sign single match result
     * @param tournamentAddress Tournament contract address
     * @param result Match result data
     * @returns EIP-712 signature
     */
    async signMatchResult(
        tournamentAddress: string,
        result: MatchResultData
    ): Promise<string> {
        try {
            const domain: EIP712Domain = {
                name: "SwissTournament",
                version: "1.0.0",
                chainId: this.chainId,
                verifyingContract: tournamentAddress,
            };

            const types = {
                MatchResult: [
                    { name: "tournamentId", type: "uint256" },
                    { name: "matchIndex", type: "uint256" },
                    { name: "result", type: "uint8" },
                    { name: "nonce", type: "uint256" },
                    { name: "deadline", type: "uint256" },
                ],
            };

            const value = {
                tournamentId: result.tournamentId,
                matchIndex: result.matchIndex,
                result: result.result,
                nonce: result.nonce,
                deadline: result.deadline,
            };

            const signature = await this.oracleWallet.signTypedData(
                domain,
                types,
                value
            );

            logger.info(
                `Signed match result for tournament ${tournamentAddress}, match ${result.matchIndex}`
            );

            return signature;
        } catch (error) {
            logger.error("Error signing match result:", error);
            throw new Error("Failed to sign match result");
        }
    }

    /**
     * Sign batch match results
     * @param tournamentAddress Tournament contract address
     * @param results Batch results data
     * @returns EIP-712 signature
     */
    async signBatchMatchResults(
        tournamentAddress: string,
        results: BatchMatchResultData
    ): Promise<string> {
        try {
            const domain: EIP712Domain = {
                name: "SwissTournament",
                version: "1.0.0",
                chainId: this.chainId,
                verifyingContract: tournamentAddress,
            };

            const types = {
                BatchMatchResult: [
                    { name: "tournamentId", type: "uint256" },
                    { name: "matchIndicesHash", type: "bytes32" },
                    { name: "resultsHash", type: "bytes32" },
                    { name: "nonce", type: "uint256" },
                    { name: "deadline", type: "uint256" },
                ],
            };

            // Calculate hashes using solidityPackedKeccak256
            const matchIndicesHash = ethers.solidityPackedKeccak256(
                results.matchIndices.map(() => "uint256"),
                results.matchIndices
            );

            const resultsHash = ethers.solidityPackedKeccak256(
                results.results.map(() => "uint8"),
                results.results
            );

            const value = {
                tournamentId: results.tournamentId,
                matchIndicesHash: matchIndicesHash,
                resultsHash: resultsHash,
                nonce: results.nonce,
                deadline: results.deadline,
            };

            const signature = await this.oracleWallet.signTypedData(
                domain,
                types,
                value
            );

            logger.info(
                `Signed batch results for tournament ${tournamentAddress}, ${results.matchIndices.length} matches`
            );

            return signature;
        } catch (error) {
            logger.error("Error signing batch results:", error);
            throw new Error("Failed to sign batch results");
        }
    }

    /**
     * Sync oracle nonce from on-chain state
     * @param tournamentAddress Tournament contract address
     * @param nonce Current on-chain nonce
     */
    syncNonce(tournamentAddress: string, nonce: number): void {
        this.oracleNonces.set(tournamentAddress, nonce);
        logger.info(`Synced oracle nonce for ${tournamentAddress}: ${nonce}`);
    }

    /**
     * Get backend oracle address
     * IMPORTANT: This address should be passed as gameAddress when creating tournaments
     * to grant it GAME_ORACLE_ROLE for match result recording
     */
    getBackendOracleAddress(): string {
        return this.oracleWallet.address;
    }

    /**
     * Create deadline timestamp (current time + validity period)
     * @param validitySeconds Validity period in seconds (default: 5 minutes)
     */
    createDeadline(validitySeconds: number = 300): number {
        return Math.floor(Date.now() / 1000) + validitySeconds;
    }
}
