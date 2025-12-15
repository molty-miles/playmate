import { createLogger } from "./logger";

const logger = createLogger("MemoryMonitor");

/**
 * Memory Pressure Monitor
 * 
 * Tracks memory usage and provides circuit breaker functionality
 * to prevent server crashes from memory exhaustion.
 */
export class MemoryMonitor {
  private checkInterval: NodeJS.Timeout | null = null;
  private readonly CHECK_INTERVAL_MS = 30000; // Check every 30 seconds
  
  // Memory thresholds (percentage of heap limit)
  private readonly WARNING_THRESHOLD = 70;
  private readonly CRITICAL_THRESHOLD = 80;
  private readonly EMERGENCY_THRESHOLD = 90;
  
  private isUnderPressure = false;
  private lastGCTime = 0;
  private readonly MIN_GC_INTERVAL_MS = 10000; // Minimum 10 seconds between forced GCs

  constructor() {
    this.startMonitoring();
  }

  /**
   * Start periodic memory monitoring
   */
  private startMonitoring(): void {
    this.checkInterval = setInterval(() => {
      this.checkMemoryPressure();
    }, this.CHECK_INTERVAL_MS);

    // Ensure cleanup on process exit
    process.on('beforeExit', () => {
      if (this.checkInterval) {
        clearInterval(this.checkInterval);
      }
    });

    logger.info('🔍 Memory monitoring started');
  }

  /**
   * Check current memory pressure and take action if needed
   */
  private checkMemoryPressure(): void {
    const memUsage = process.memoryUsage();
    const v8 = require('v8');
    const heapStats = v8.getHeapStatistics();
    const heapLimit = heapStats.heap_size_limit;
    
    const heapUsedMB = Math.round(memUsage.heapUsed / 1024 / 1024);
    const heapLimitMB = Math.round(heapLimit / 1024 / 1024);
    const heapPercentage = Math.round((memUsage.heapUsed / heapLimit) * 100);

    // Update pressure state
    const wasUnderPressure = this.isUnderPressure;
    this.isUnderPressure = heapPercentage >= this.WARNING_THRESHOLD;

    // Log state changes
    if (this.isUnderPressure && !wasUnderPressure) {
      logger.warn(`⚠️ Memory pressure detected: ${heapUsedMB}MB / ${heapLimitMB}MB (${heapPercentage}%)`);
    } else if (!this.isUnderPressure && wasUnderPressure) {
      logger.info(`✅ Memory pressure relieved: ${heapUsedMB}MB / ${heapLimitMB}MB (${heapPercentage}%)`);
    }

    // Take action based on severity
    if (heapPercentage >= this.EMERGENCY_THRESHOLD) {
      logger.error(`🚨 EMERGENCY: Memory usage at ${heapPercentage}% - forcing immediate GC`);
      this.forceGarbageCollection();
    } else if (heapPercentage >= this.CRITICAL_THRESHOLD) {
      logger.warn(`⚠️ CRITICAL: Memory usage at ${heapPercentage}% - triggering GC`);
      this.forceGarbageCollection();
    } else if (heapPercentage >= this.WARNING_THRESHOLD) {
      logger.warn(`⚠️ WARNING: Memory usage at ${heapPercentage}%`);
    }
  }

  /**
   * Force garbage collection if available and not done recently
   */
  private forceGarbageCollection(): void {
    const now = Date.now();
    
    // Rate limit forced GCs to prevent performance degradation
    if (now - this.lastGCTime < this.MIN_GC_INTERVAL_MS) {
      return;
    }

    if (global.gc) {
      const beforeGC = process.memoryUsage().heapUsed;
      global.gc();
      const afterGC = process.memoryUsage().heapUsed;
      const freed = (beforeGC - afterGC) / 1024 / 1024;
      
      this.lastGCTime = now;
      
      if (freed > 10) {
        logger.info(`🗑️ Forced GC freed ${freed.toFixed(1)}MB`);
      }
    }
  }

  /**
   * Check if system is under memory pressure
   * Used by services to decide whether to accept new work
   */
  public isMemoryPressureHigh(): boolean {
    return this.isUnderPressure;
  }

  /**
   * Get current memory usage percentage
   */
  public getMemoryUsagePercentage(): number {
    const memUsage = process.memoryUsage();
    const v8 = require('v8');
    const heapStats = v8.getHeapStatistics();
    const heapLimit = heapStats.heap_size_limit;
    
    return Math.round((memUsage.heapUsed / heapLimit) * 100);
  }

  /**
   * Get detailed memory statistics
   */
  public getMemoryStats(): {
    heapUsedMB: number;
    heapTotalMB: number;
    heapLimitMB: number;
    heapPercentage: number;
    isUnderPressure: boolean;
  } {
    const memUsage = process.memoryUsage();
    const v8 = require('v8');
    const heapStats = v8.getHeapStatistics();
    const heapLimit = heapStats.heap_size_limit;
    
    return {
      heapUsedMB: Math.round(memUsage.heapUsed / 1024 / 1024),
      heapTotalMB: Math.round(memUsage.heapTotal / 1024 / 1024),
      heapLimitMB: Math.round(heapLimit / 1024 / 1024),
      heapPercentage: Math.round((memUsage.heapUsed / heapLimit) * 100),
      isUnderPressure: this.isUnderPressure,
    };
  }

  /**
   * Manually trigger memory check (useful for testing or on-demand checks)
   */
  public checkNow(): void {
    this.checkMemoryPressure();
  }

  /**
   * Stop monitoring
   */
  public stop(): void {
    if (this.checkInterval) {
      clearInterval(this.checkInterval);
      this.checkInterval = null;
      logger.info('🛑 Memory monitoring stopped');
    }
  }
}

// Export singleton instance
export const memoryMonitor = new MemoryMonitor();
