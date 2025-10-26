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
    const game1 = queue.shift()!;
    const game2 = queue.shift()!;

    try {
      // TODO: Implement actual matching logic
      // This would typically involve verifying both games are still waiting
      // and then joining player2 from game2 to game1

      logger.info(
        `Potential match found: ${game1.gameId} and ${game2.gameId}`
      );

      // For now, just log. In production, you'd:
      // 1. Verify both games are still in "waiting" status
      // 2. Get player IDs from both games
      // 3. Cancel one game and join its player to the other game
      // 4. Emit events to notify both players
    } catch (error) {
      logger.error("Error during matchmaking:", error);
      // Re-add games to queue if matching failed
      queue.unshift(game2);
      queue.unshift(game1);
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
