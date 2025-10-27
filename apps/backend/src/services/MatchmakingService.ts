import { RuleType } from "@skillpot/shared-types";
import { GameService } from "./GameService";
import { createLogger } from "../utils/logger";

const logger = createLogger("MatchmakingService");

interface QueueEntry {
  gameId: string;
  ruleType: RuleType;
  stake: string;
  timestamp: number;
}

export class MatchmakingService {
  private queue: Map<string, QueueEntry[]> = new Map();

  constructor(private gameService: GameService) {}

  /**
   * Add a game to the matchmaking queue
   */
  async addToQueue(
    gameId: string,
    ruleType: RuleType,
    stake: string
  ): Promise<void> {
    const queueKey = this.getQueueKey(ruleType, stake);

    if (!this.queue.has(queueKey)) {
      this.queue.set(queueKey, []);
    }

    const entry: QueueEntry = {
      gameId,
      ruleType,
      stake,
      timestamp: Date.now(),
    };

    const queue = this.queue.get(queueKey)!;
    queue.push(entry);

    logger.info(
      `Game ${gameId} added to queue. Key: ${queueKey}, Queue size: ${queue.length}`
    );

    // Try to match immediately
    await this.tryMatch(queueKey);
  }

  /**
   * Remove a game from the matchmaking queue
   */
  removeFromQueue(gameId: string): void {
    for (const [key, queue] of this.queue.entries()) {
      const index = queue.findIndex((entry) => entry.gameId === gameId);
      if (index !== -1) {
        queue.splice(index, 1);
        logger.info(`Game ${gameId} removed from queue. Key: ${key}`);
        return;
      }
    }
  }

  /**
   * Try to match games in a specific queue
   */
  private async tryMatch(queueKey: string): Promise<void> {
    const queue = this.queue.get(queueKey);

    if (!queue || queue.length < 2) {
      return; // Need at least 2 games to match
    }

    // Take the first two games
    const game1Entry = queue.shift()!;
    const game2Entry = queue.shift()!;

    try {
      // Get both games from database to verify they're still waiting
      const game1 = await this.gameService.getGame(game1Entry.gameId);
      const game2 = await this.gameService.getGame(game2Entry.gameId);

      // Verify both games exist and are still waiting
      if (!game1 || game1.status !== "waiting") {
        logger.warn(`Game ${game1Entry.gameId} is no longer available for matching`);
        // Re-add game2 to queue since it's still valid
        if (game2 && game2.status === "waiting") {
          queue.unshift(game2Entry);
        }
        return;
      }

      if (!game2 || game2.status !== "waiting") {
        logger.warn(`Game ${game2Entry.gameId} is no longer available for matching`);
        // Re-add game1 to queue since it's still valid
        queue.unshift(game1Entry);
        return;
      }

      // Perform the match: player1 from game2 joins game1
      logger.info(`Matching games: ${game1.id} and ${game2.id}`);

      // Join player1 of game2 to game1
      await this.gameService.joinGame(game2.player1_id, {
        game_id: game1.id,
      });

      // Cancel game2 since its player joined game1
      await this.gameService.cancelGame(game2.id);

      logger.info(
        `Match completed: Player ${game2.player1_id} joined game ${game1.id}, game ${game2.id} cancelled`
      );
    } catch (error) {
      logger.error("Error during matchmaking:", error);
      // Re-add games to queue if matching failed
      queue.unshift(game2Entry);
      queue.unshift(game1Entry);
    }
  }

  /**
   * Get the queue key for a rule type and stake combination
   */
  private getQueueKey(ruleType: RuleType, stake: string): string {
    return `${ruleType}:${stake}`;
  }

  /**
   * Clean up old entries from the queue
   */
  cleanupOldEntries(maxAgeMs: number = 300000): void {
    const now = Date.now();

    for (const [key, queue] of this.queue.entries()) {
      const filtered = queue.filter(
        (entry) => now - entry.timestamp < maxAgeMs
      );

      if (filtered.length !== queue.length) {
        this.queue.set(key, filtered);
        logger.info(
          `Cleaned up ${queue.length - filtered.length} old entries from queue ${key}`
        );
      }
    }
  }

  /**
   * Get current queue status
   */
  getQueueStatus(): Record<string, number> {
    const status: Record<string, number> = {};

    for (const [key, queue] of this.queue.entries()) {
      status[key] = queue.length;
    }

    return status;
  }
}
