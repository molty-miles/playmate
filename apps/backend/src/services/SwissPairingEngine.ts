import crypto from "crypto";

/**
 * Swiss Pairing Engine
 * Implements deterministic Swiss tournament pairing with Buchholz tiebreaks
 * 
 * Swiss System Rules:
 * - Players are paired against opponents with similar scores
 * - No player faces the same opponent twice
 * - Odd number of players: one player gets a bye (1 point)
 * - Tiebreaks: Buchholz score (sum of opponents' scores)
 */

export interface Player {
    id: string;
    walletAddress: string;
    score: number; // Doubled for half-points (e.g., 5.5 = 11)
    buchholzScore: number;
    opponentIds: string[]; // IDs of previous opponents
    hasReceivedBye: boolean;
}

export interface Pairing {
    playerAId: string;
    playerBId: string | null; // null for bye
    playerAAddress: string;
    playerBAddress: string | null;
}

export interface PairingResult {
    pairings: Pairing[];
    seed: string;
    round: number;
}

export class SwissPairingEngine {
    /**
     * Generate deterministic pairings for a Swiss tournament round
     * @param players Array of players with current scores and opponent history
     * @param round Current round number
     * @param tournamentId Tournament identifier for seed generation
     * @param blockHash Optional blockchain block hash for additional entropy
     * @returns Pairing result with deterministic seed
     */
    static generatePairings(
        players: Player[],
        round: number,
        tournamentId: string,
        blockHash?: string
    ): PairingResult {
        // Generate deterministic seed
        const seed = this.generateSeed(tournamentId, round, blockHash);

        // Create a copy of players to avoid mutation
        const activePlayers = players.filter(p => p.score >= 0); // Filter out withdrawn players

        if (activePlayers.length === 0) {
            throw new Error("No active players to pair");
        }

        if (activePlayers.length === 1) {
            // Single player gets a bye
            return {
                pairings: [{
                    playerAId: activePlayers[0].id,
                    playerBId: null,
                    playerAAddress: activePlayers[0].walletAddress,
                    playerBAddress: null,
                }],
                seed,
                round,
            };
        }

        // Sort players by score (descending), then by Buchholz (descending)
        const sortedPlayers = [...activePlayers].sort((a, b) => {
            if (b.score !== a.score) {
                return b.score - a.score;
            }
            return b.buchholzScore - a.buchholzScore;
        });

        // Group players by score
        const scoreGroups = this.groupPlayersByScore(sortedPlayers);

        // Generate pairings
        const pairings: Pairing[] = [];
        const paired = new Set<string>();
        let byePlayer: Player | null = null;

        // If odd number of players, assign bye to lowest-scoring player who hasn't had one
        if (sortedPlayers.length % 2 === 1) {
            byePlayer = this.selectByePlayer(sortedPlayers, paired);
            if (byePlayer) {
                paired.add(byePlayer.id);
                pairings.push({
                    playerAId: byePlayer.id,
                    playerBId: null,
                    playerAAddress: byePlayer.walletAddress,
                    playerBAddress: null,
                });
            }
        }

        // Pair players within score groups
        for (const group of scoreGroups) {
            const unpaired = group.filter(p => !paired.has(p.id));

            while (unpaired.length >= 2) {
                const player1 = unpaired.shift()!;
                paired.add(player1.id);

                // Find best opponent (hasn't played before, similar score)
                const opponent = this.findBestOpponent(player1, unpaired);

                if (opponent) {
                    const opponentIndex = unpaired.indexOf(opponent);
                    unpaired.splice(opponentIndex, 1);
                    paired.add(opponent.id);

                    pairings.push({
                        playerAId: player1.id,
                        playerBId: opponent.id,
                        playerAAddress: player1.walletAddress,
                        playerBAddress: opponent.walletAddress,
                    });
                } else {
                    // No valid opponent in this group, will be paired with next group
                    unpaired.push(player1);
                    paired.delete(player1.id);
                    break;
                }
            }
        }

        // Handle any remaining unpaired players (cross-group pairing)
        const remainingPlayers = sortedPlayers.filter(p => !paired.has(p.id));
        while (remainingPlayers.length >= 2) {
            const player1 = remainingPlayers.shift()!;
            const opponent = this.findBestOpponent(player1, remainingPlayers);

            if (opponent) {
                const opponentIndex = remainingPlayers.indexOf(opponent);
                remainingPlayers.splice(opponentIndex, 1);

                pairings.push({
                    playerAId: player1.id,
                    playerBId: opponent.id,
                    playerAAddress: player1.walletAddress,
                    playerBAddress: opponent.walletAddress,
                });
            } else {
                throw new Error("Unable to find valid pairing for player: " + player1.id);
            }
        }

        return {
            pairings,
            seed,
            round,
        };
    }

    /**
     * Calculate Buchholz tiebreak score for a player
     * Buchholz = sum of all opponents' scores
     * @param playerId Player to calculate for
     * @param players All players in tournament
     * @param matches All matches played so far
     */
    static calculateBuchholzScore(
        playerId: string,
        players: Map<string, Player>,
        opponentIds: string[]
    ): number {
        let buchholz = 0;

        for (const opponentId of opponentIds) {
            const opponent = players.get(opponentId);
            if (opponent) {
                buchholz += opponent.score;
            }
        }

        return buchholz;
    }

    /**
     * Generate deterministic seed for pairing
     * @param tournamentId Tournament identifier
     * @param round Round number
     * @param blockHash Optional blockchain block hash
     */
    private static generateSeed(
        tournamentId: string,
        round: number,
        blockHash?: string
    ): string {
        const data = `${tournamentId}-${round}-${blockHash || "default"}`;
        return crypto.createHash("sha256").update(data).digest("hex");
    }

    /**
     * Group players by score
     */
    private static groupPlayersByScore(players: Player[]): Player[][] {
        const groups: Map<number, Player[]> = new Map();

        for (const player of players) {
            const score = player.score;
            if (!groups.has(score)) {
                groups.set(score, []);
            }
            groups.get(score)!.push(player);
        }

        // Return groups sorted by score (descending)
        return Array.from(groups.entries())
            .sort((a, b) => b[0] - a[0])
            .map(([_, players]) => players);
    }

    /**
     * Select player to receive bye (lowest score, hasn't had bye before)
     */
    private static selectByePlayer(
        players: Player[],
        paired: Set<string>
    ): Player | null {
        // Reverse order (lowest score first)
        for (let i = players.length - 1; i >= 0; i--) {
            const player = players[i];
            if (!paired.has(player.id) && !player.hasReceivedBye) {
                return player;
            }
        }

        // If all players have had a bye, give it to lowest-scoring unpaired player
        for (let i = players.length - 1; i >= 0; i--) {
            const player = players[i];
            if (!paired.has(player.id)) {
                return player;
            }
        }

        return null;
    }

    /**
     * Find best opponent for a player
     * Criteria:
     * 1. Haven't played before
     * 2. Similar score (prefer same score group)
     * 3. Similar Buchholz score
     */
    private static findBestOpponent(
        player: Player,
        candidates: Player[]
    ): Player | null {
        // Filter out players already faced
        const validOpponents = candidates.filter(
            c => !player.opponentIds.includes(c.id) && c.id !== player.id
        );

        if (validOpponents.length === 0) {
            return null;
        }

        // Sort by score difference, then by Buchholz difference
        validOpponents.sort((a, b) => {
            const scoreDiffA = Math.abs(a.score - player.score);
            const scoreDiffB = Math.abs(b.score - player.score);

            if (scoreDiffA !== scoreDiffB) {
                return scoreDiffA - scoreDiffB;
            }

            const buchholzDiffA = Math.abs(a.buchholzScore - player.buchholzScore);
            const buchholzDiffB = Math.abs(b.buchholzScore - player.buchholzScore);

            return buchholzDiffA - buchholzDiffB;
        });

        return validOpponents[0];
    }

    /**
     * Flatten pairings for contract submission
     * Format: [playerA1, playerB1, playerA2, playerB2, ...]
     */
    static flattenPairings(pairings: Pairing[]): string[] {
        const flattened: string[] = [];

        for (const pairing of pairings) {
            flattened.push(pairing.playerAAddress);
            flattened.push(pairing.playerBAddress || "0x0000000000000000000000000000000000000000");
        }

        return flattened;
    }

    /**
     * Validate pairings
     * Ensures no duplicate pairings and all players are accounted for
     */
    static validatePairings(pairings: Pairing[], players: Player[]): boolean {
        const pairedPlayers = new Set<string>();

        for (const pairing of pairings) {
            // Check for duplicates
            if (pairedPlayers.has(pairing.playerAId)) {
                return false;
            }
            pairedPlayers.add(pairing.playerAId);

            if (pairing.playerBId) {
                if (pairedPlayers.has(pairing.playerBId)) {
                    return false;
                }
                pairedPlayers.add(pairing.playerBId);
            }

            // Check that players haven't faced each other
            const playerA = players.find(p => p.id === pairing.playerAId);
            if (playerA && pairing.playerBId) {
                if (playerA.opponentIds.includes(pairing.playerBId)) {
                    return false;
                }
            }
        }

        // Check that all active players are paired
        const activePlayers = players.filter(p => p.score >= 0);
        if (pairedPlayers.size !== activePlayers.length) {
            return false;
        }

        return true;
    }

    /**
     * Calculate recommended number of rounds for Swiss tournament
     * Formula: ceil(log2(n)) where n is number of players
     */
    static calculateRecommendedRounds(playerCount: number): number {
        if (playerCount < 2) return 0;
        return Math.ceil(Math.log2(playerCount));
    }
}
