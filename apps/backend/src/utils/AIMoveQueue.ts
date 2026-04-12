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
 * PERFORMANCE: Uses head-pointer approach for O(1) dequeue instead of O(N) array.shift().
 * updateConcurrency() allows the MemoryMonitor to live-adjust concurrency at runtime.
 */
export class AIMoveQueue {
  private queue: QueueEntry[] = [];
  private headIndex = 0; // O(1) dequeue: advance pointer instead of shift()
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

  constructor(maxConcurrent = 20, queueTimeout = 10000) {
    this.maxConcurrent = maxConcurrent;
    this.queueTimeout = queueTimeout;
  }

  /**
   * Add AI move to queue.
   * Returns a promise that resolves when it's this game's turn to process.
   */
  async enqueue(gameId: string, priority = 0): Promise<void> {
    // Check if already in queue or processing
    if (this.processing.has(gameId)) {
      logger.debug(`Game ${gameId} already processing, skipping queue`);
      return;
    }

    // Only scan the live portion of the queue (after headIndex)
    const existingIndex = this.queue.findIndex(
      (entry, idx) => idx >= this.headIndex && entry.gameId === gameId
    );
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

      // Sort only the live portion for priority ordering
      const live = this.queue.slice(this.headIndex);
      live.sort((a, b) => {
        if (a.priority !== b.priority) return a.priority - b.priority;
        return a.addedAt - b.addedAt;
      });
      // Replace queue with sorted live entries (reset head)
      this.queue = live;
      this.headIndex = 0;

      logger.debug(
        `AI move queued for game ${gameId} (queue size: ${this.queue.length - this.headIndex}, processing: ${this.processing.size})`
      );

      // Set timeout for queue wait
      const timeoutId = setTimeout(() => {
        // Find in live portion
        const idx = this.queue.findIndex(
          (e, i) => i >= this.headIndex && e.gameId === gameId
        );
        if (idx !== -1) {
          // Swap with head and advance — effectively O(1) removal of timed-out entry
          this.queue.splice(idx, 1);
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
   * Process next queued AI move if capacity available.
   * Uses head-pointer for O(1) dequeue — no array shifting.
   */
  private processNext(): void {
    if (this.processing.size >= this.maxConcurrent) return;

    // Compact queue periodically: if head has consumed more than half, rebuild
    if (this.headIndex > 0 && this.headIndex >= this.queue.length / 2) {
      this.queue = this.queue.slice(this.headIndex);
      this.headIndex = 0;
    }

    if (this.headIndex >= this.queue.length) return;

    // O(1) dequeue via head pointer
    const entry = this.queue[this.headIndex++];
    this.processing.add(entry.gameId);

    const waitTime = Date.now() - entry.addedAt;
    logger.info(
      `Processing AI move for game ${entry.gameId} (waited ${waitTime}ms, queue: ${this.queue.length - this.headIndex}, active: ${this.processing.size})`
    );

    entry.resolve();

    // Fill remaining capacity
    if (this.processing.size < this.maxConcurrent) {
      this.processNext();
    }
  }

  /**
   * Live-update concurrency limit (called by MemoryMonitor for adaptive scaling).
   * Immediately utilises any new capacity by triggering processNext().
   */
  public updateConcurrency(n: number): void {
    const prev = this.maxConcurrent;
    this.maxConcurrent = n;
    if (n > prev) {
      // New slots opened up — try to fill them
      this.processNext();
    }
    logger.info(`AI queue concurrency updated: ${prev} → ${n}`);
  }

  /**
   * Get queue stats for monitoring
   */
  getStats() {
    return {
      queueLength: this.queue.length - this.headIndex,
      processing: this.processing.size,
      maxConcurrent: this.maxConcurrent,
      utilizationPercent: Math.round((this.processing.size / this.maxConcurrent) * 100),
    };
  }

  /**
   * Get health status for debugging and monitoring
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
    const index = this.queue.findIndex(
      (entry, i) => i >= this.headIndex && entry.gameId === gameId
    );
    if (index !== -1) {
      const entry = this.queue.splice(index, 1)[0];
      // Adjust headIndex if we removed before the head
      if (index < this.headIndex) this.headIndex = Math.max(0, this.headIndex - 1);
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
    for (let i = this.headIndex; i < this.queue.length; i++) {
      this.queue[i].reject(new Error('AI move queue cleared'));
    }
    this.queue = [];
    this.headIndex = 0;
    this.processing.clear();
    logger.info('AI move queue cleared');
  }
}

// Export singleton instance
// SCALED for 1000+ concurrent players: 20 concurrent AI moves by default.
// MemoryMonitor calls aiMoveQueue.updateConcurrency() at runtime to adapt.
export const aiMoveQueue = new AIMoveQueue(
  parseInt(process.env.AI_MOVE_CONCURRENCY || '20'),
  parseInt(process.env.AI_MOVE_QUEUE_TIMEOUT || '10000')
);
