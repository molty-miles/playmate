import { createLogger } from "./logger";

const logger = createLogger("AIMoveQueue");

interface QueueEntry {
  gameId: string;
  priority: number; // Lower number = higher priority
  addedAt: number;
  resolve: () => void;
  reject: (error: Error) => void;
}

/**
 * AI Move Queue - Prevents server overload from simultaneous AI computations
 *
 * Problem: Without queueing, 100 simultaneous AI games = 100 concurrent minimax calculations = OOM crash
 * Solution: Process AI moves sequentially with configurable concurrency limit
 *
 * For 1000 concurrent users:
 * - Assume 50% playing against AI = 500 AI games
 * - Concurrency limit of 5 = max 5 AI calculations at once
 * - Avg AI move time: 200-900ms (depending on difficulty)
 * - Queue throughput: 5-25 moves/second
 * - Max queue wait time: ~20 seconds under peak load
 */
export class AIMoveQueue {
  private queue: QueueEntry[] = [];
  private processing: Set<string> = new Set();
  private maxConcurrent: number;
  private queueTimeout: number; // ms

  // Health tracking for monitoring and debugging
  private healthMetrics = {
    totalCompleted: 0,
    totalFailed: 0,
    consecutiveFailures: 0,
    totalWaitTime: 0,
    lastCompletedAt: 0,
    lastFailedAt: 0,
  };

  constructor(maxConcurrent = 20, queueTimeout = 30000) {
    this.maxConcurrent = maxConcurrent;
    this.queueTimeout = queueTimeout;
  }

  /**
   * Add AI move to queue
   * Returns a promise that resolves when it's this game's turn to process
   */
  async enqueue(gameId: string, priority = 0): Promise<void> {
    // Check if already in queue or processing
    if (this.processing.has(gameId)) {
      logger.debug(`Game ${gameId} already processing, skipping queue`);
      return;
    }

    const existingIndex = this.queue.findIndex(entry => entry.gameId === gameId);
    if (existingIndex !== -1) {
      logger.debug(`Game ${gameId} already in queue, skipping duplicate`);
      return;
    }

    return new Promise((resolve, reject) => {
      const entry: QueueEntry = {
        gameId,
        priority,
        addedAt: Date.now(),
        resolve,
        reject,
      };

      this.queue.push(entry);
      this.queue.sort((a, b) => {
        // Sort by priority first, then by addedAt (FIFO for same priority)
        if (a.priority !== b.priority) {
          return a.priority - b.priority;
        }
        return a.addedAt - b.addedAt;
      });

      logger.debug(
        `AI move queued for game ${gameId} (queue size: ${this.queue.length}, processing: ${this.processing.size})`
      );

      // Set timeout for queue wait
      const timeoutId = setTimeout(() => {
        const index = this.queue.findIndex(e => e.gameId === gameId);
        if (index !== -1) {
          this.queue.splice(index, 1);
          reject(new Error(`AI move queue timeout for game ${gameId}`));
          logger.warn(`AI move queue timeout for game ${gameId} after ${this.queueTimeout}ms`);
        }
      }, this.queueTimeout);

      // Clear timeout when resolved or rejected
      const originalResolve = resolve;
      const originalReject = reject;
      entry.resolve = () => {
        clearTimeout(timeoutId);
        originalResolve();
      };
      entry.reject = (error) => {
        clearTimeout(timeoutId);
        originalReject(error);
      };

      // Try to process next in queue
      this.processNext();
    });
  }

  /**
   * Mark AI move as complete and process next in queue
   */
  complete(gameId: string): void {
    this.processing.delete(gameId);
    logger.debug(
      `AI move completed for game ${gameId} (processing: ${this.processing.size})`
    );
    this.processNext();
  }

  /**
   * Process next queued AI move if capacity available
   */
  private processNext(): void {
    // Check if we have capacity
    if (this.processing.size >= this.maxConcurrent) {
      return;
    }

    // Get next entry from queue
    const entry = this.queue.shift();
    if (!entry) {
      return;
    }

    // Mark as processing
    this.processing.add(entry.gameId);

    const waitTime = Date.now() - entry.addedAt;
    logger.info(
      `Processing AI move for game ${entry.gameId} (waited ${waitTime}ms, queue: ${this.queue.length}, active: ${this.processing.size})`
    );

    // Resolve promise to allow AI move to proceed
    entry.resolve();

    // Try to process more if capacity available
    if (this.processing.size < this.maxConcurrent) {
      this.processNext();
    }
  }

  /**
   * Get queue stats for monitoring
   */
  getStats() {
    return {
      queueLength: this.queue.length,
      processing: this.processing.size,
      maxConcurrent: this.maxConcurrent,
      utilizationPercent: Math.round((this.processing.size / this.maxConcurrent) * 100),
    };
  }

  /**
   * Get health status for debugging and monitoring
   * Useful for identifying patterns in AI move failures
   */
  getHealthStatus() {
    const avgWaitTime = this.healthMetrics.totalCompleted > 0
      ? Math.round(this.healthMetrics.totalWaitTime / this.healthMetrics.totalCompleted)
      : 0;

    return {
      ...this.healthMetrics,
      avgWaitTimeMs: avgWaitTime,
      successRate: this.healthMetrics.totalCompleted > 0
        ? Math.round((this.healthMetrics.totalCompleted / (this.healthMetrics.totalCompleted + this.healthMetrics.totalFailed)) * 100)
        : 100,
      isHealthy: this.healthMetrics.consecutiveFailures < 5,
    };
  }

  /**
   * Record a successful completion
   */
  recordSuccess(waitTimeMs: number): void {
    this.healthMetrics.totalCompleted++;
    this.healthMetrics.consecutiveFailures = 0;
    this.healthMetrics.totalWaitTime += waitTimeMs;
    this.healthMetrics.lastCompletedAt = Date.now();
  }

  /**
   * Record a failure
   */
  recordFailure(): void {
    this.healthMetrics.totalFailed++;
    this.healthMetrics.consecutiveFailures++;
    this.healthMetrics.lastFailedAt = Date.now();

    if (this.healthMetrics.consecutiveFailures >= 5) {
      logger.warn(`⚠️ AI Move Queue health degraded: ${this.healthMetrics.consecutiveFailures} consecutive failures`);
    }
  }

  /**
   * Remove game from queue (e.g., if game was cancelled)
   */
  remove(gameId: string): void {
    const index = this.queue.findIndex(entry => entry.gameId === gameId);
    if (index !== -1) {
      const entry = this.queue.splice(index, 1)[0];
      entry.reject(new Error(`AI move cancelled for game ${gameId}`));
      logger.debug(`Removed game ${gameId} from AI move queue`);
    }

    if (this.processing.has(gameId)) {
      this.processing.delete(gameId);
      logger.debug(`Removed game ${gameId} from AI processing`);
      this.processNext();
    }
  }

  /**
   * Clear all queued and processing entries
   */
  clear(): void {
    for (const entry of this.queue) {
      entry.reject(new Error('AI move queue cleared'));
    }
    this.queue = [];
    this.processing.clear();
    logger.info('AI move queue cleared');
  }
}

// Export singleton instance
// SCALED for 1000+ concurrent players: Increased from 5 to 20 for 4x concurrency
// Supports 500+ concurrent AI games with acceptable wait times
export const aiMoveQueue = new AIMoveQueue(
  parseInt(process.env.AI_MOVE_CONCURRENCY || '20'),
  parseInt(process.env.AI_MOVE_QUEUE_TIMEOUT || '30000')
);
