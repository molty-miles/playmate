#!/usr/bin/env node

/**
 * 1000+ Player Load Test for Onchain Checkers
 * 
 * Tests system capacity with 1000 concurrent players:
 * - 500 practice games vs AI (most demanding scenario)
 * - 200 matchmaking games (competitive)
 * - 300 idle spectators (lobby monitoring)
 * 
 * Performance Targets:
 * - API response p95 < 500ms
 * - AI move response p95 < 300ms  
 * - Memory usage < 70% (5GB of 7GB heap)
 * - Error rate < 5%
 * - Socket connection stability > 95%
 */

import http from 'http';
import { io } from 'socket.io-client';
import { performance } from 'perf_hooks';

const CONFIG = {
  // Test Configuration
  totalPlayers: 1000,
  aiGames: 500,           // Most resource intensive
  matchmakingGames: 200,  // Medium resource usage
  spectators: 300,        // Low resource usage
  
  // Performance Thresholds
  targets: {
    apiResponseTimeP95: 500,     // 500ms
    aiMoveTimeP95: 300,          // 300ms
    memoryUsageMax: 70,          // 70%
    errorRateMax: 5,             // 5%
    connectionStability: 95      // 95%
  },
  
  // Test Duration
  testDuration: 10 * 60 * 1000, // 10 minutes
  rampUpTime: 60 * 1000,        // 1 minute ramp up
  
  // Server Configuration
  backendUrl: process.env.BACKEND_URL || 'http://localhost:3001',
  apiUrl: process.env.API_URL || 'http://localhost:3001/api',
  
  // Game Settings
  aiDifficulty: 'hard',          // Most demanding AI
  gameDelay: 2000,               // 2 seconds between moves
};

// Performance tracking
const metrics = {
  apiResponseTimes: [],
  aiMoveTimes: [],
  memoryUsage: [],
  errorCount: 0,
  totalRequests: 0,
  connectedSockets: 0,
  disconnectedSockets: 0,
  activeGames: 0,
  startTime: Date.now(),
};

// Player simulation class
class PlayerSimulator {
  constructor(id, type) {
    this.id = id;
    this.type = type; // 'ai', 'matchmaking', 'spectator'
    this.socket = null;
    this.gameId = null;
    this.isConnected = false;
    this.moveCount = 0;
    this.responseTimes = [];
    this.lastActivity = Date.now();
  }

  async initialize() {
    try {
      // Connect socket
      this.socket = io(CONFIG.backendUrl, {
        transports: ['websocket'],
        timeout: 5000,
        reconnection: true,
        reconnectionDelay: 1000,
        reconnectionAttempts: 3,
      });

      this.socket.on('connect', () => {
        this.isConnected = true;
        metrics.connectedSockets++;
        console.log(`✅ Player ${this.id} (${this.type}) connected`);
        this.handleConnection();
      });

      this.socket.on('disconnect', () => {
        this.isConnected = false;
        metrics.disconnectedSockets++;
        console.log(`❌ Player ${this.id} (${this.type}) disconnected`);
      });

      this.socket.on('connect_error', (error) => {
        metrics.errorCount++;
        console.error(`🚫 Player ${this.id} connection error:`, error.message);
      });

      // AI Game specific handlers
      if (this.type === 'ai') {
        this.setupAIGameHandlers();
      } else if (this.type === 'matchmaking') {
        this.setupMatchmakingHandlers();
      } else {
        this.setupSpectatorHandlers();
      }

    } catch (error) {
      metrics.errorCount++;
      console.error(`💥 Player ${this.id} initialization failed:`, error.message);
    }
  }

  handleConnection() {
    const now = Date.now();
    
    switch (this.type) {
      case 'ai':
        this.startAIGame();
        break;
      case 'matchmaking':
        this.joinMatchmaking();
        break;
      case 'spectator':
        this.joinLobby();
        break;
    }
    
    this.lastActivity = now;
  }

  setupAIGameHandlers() {
    if (!this.socket) return;

    this.socket.on('game_created', (gameData) => {
      this.gameId = gameData.gameId;
      metrics.activeGames++;
      console.log(`🎮 Player ${this.id} AI game created: ${this.gameId}`);
      
      // Start AI move simulation
      setTimeout(() => this.simulateAIMoves(), CONFIG.gameDelay);
    });

    this.socket.on('move_made', (moveData) => {
      const responseTime = Date.now() - this.lastActivity;
      this.responseTimes.push(responseTime);
      metrics.aiMoveTimes.push(responseTime);
      
      console.log(`🤖 Player ${this.id} move ${this.moveCount}: ${responseTime}ms`);
      this.moveCount++;
      this.lastActivity = Date.now();
    });
  }

  setupMatchmakingHandlers() {
    if (!this.socket) return;

    this.socket.on('game_found', (gameData) => {
      this.gameId = gameData.gameId;
      metrics.activeGames++;
      console.log(`🎯 Player ${this.id} matched: ${this.gameId}`);
    });
  }

  setupSpectatorHandlers() {
    if (!this.socket) return;

    // Monitor lobby for activity without playing
    this.socket.on('lobby_update', (lobbyData) => {
      this.lastActivity = Date.now();
    });
  }

  async startAIGame() {
    try {
      const startTime = performance.now();
      
      this.socket.emit('create_game', {
        mode: 'practice',
        type: 'checkers',
        difficulty: CONFIG.aiDifficulty,
        gameName: `Load Test AI Game ${this.id}`
      });

      const responseTime = performance.now() - startTime;
      metrics.apiResponseTimes.push(responseTime);

    } catch (error) {
      metrics.errorCount++;
      console.error(`💥 Player ${this.id} AI game creation failed:`, error.message);
    }
  }

  joinMatchmaking() {
    try {
      this.socket.emit('join_matchmaking', {
        gameType: 'checkers',
        timeControl: 'classical'
      });
    } catch (error) {
      metrics.errorCount++;
      console.error(`💥 Player ${this.id} matchmaking failed:`, error.message);
    }
  }

  joinLobby() {
    // Spectators just monitor the lobby
    console.log(`👁️ Player ${this.id} joined as spectator`);
  }

  async simulateAIMoves() {
    if (!this.socket || !this.gameId) return;

    // Simulate multiple AI moves per game
    for (let i = 0; i < 10; i++) {
      if (!this.isConnected) break;

      try {
        const startTime = performance.now();
        
        this.socket.emit('make_move', {
          gameId: this.gameId,
          move: {
            from: { row: 2, col: 1 },
            to: { row: 3, col: 2 }
          }
        });

        const responseTime = performance.now() - startTime;
        metrics.apiResponseTimes.push(responseTime);

        // Wait between moves
        await new Promise(resolve => setTimeout(resolve, CONFIG.gameDelay));

      } catch (error) {
        metrics.errorCount++;
        console.error(`💥 Player ${this.id} move ${i} failed:`, error.message);
      }
    }
  }

  disconnect() {
    if (this.socket) {
      this.socket.disconnect();
    }
  }
}

// Load test orchestrator
class LoadTestOrchestrator {
  constructor() {
    this.players = [];
    this.isRunning = false;
    this.startTime = null;
  }

  async initialize() {
    console.log('🚀 Initializing 1000+ Player Load Test');
    console.log(`Configuration:`, CONFIG);
    
    // Create player simulators
    for (let i = 0; i < CONFIG.aiGames; i++) {
      this.players.push(new PlayerSimulator(i, 'ai'));
    }
    
    for (let i = CONFIG.aiGames; i < CONFIG.aiGames + CONFIG.matchmakingGames; i++) {
      this.players.push(new PlayerSimulator(i, 'matchmaking'));
    }
    
    for (let i = CONFIG.aiGames + CONFIG.matchmakingGames; i < CONFIG.totalPlayers; i++) {
      this.players.push(new PlayerSimulator(i, 'spectator'));
    }

    console.log(`📊 Created ${this.players.length} player simulators:`);
    console.log(`   - AI Games: ${CONFIG.aiGames}`);
    console.log(`   - Matchmaking: ${CONFIG.matchmakingGames}`);
    console.log(`   - Spectators: ${CONFIG.spectators}`);
  }

  async startTest() {
    console.log('🔥 Starting load test...');
    this.isRunning = true;
    this.startTime = Date.now();

    // Ramp up connections
    const playersPerSecond = Math.ceil(this.players.length / (CONFIG.rampUpTime / 1000));
    let connectedCount = 0;

    for (const player of this.players) {
      if (!this.isRunning) break;

      player.initialize();
      connectedCount++;

      // Stagger connections during ramp up
      if (connectedCount < this.players.length) {
        await new Promise(resolve => setTimeout(resolve, 1000 / playersPerSecond));
      }
    }

    // Run test for specified duration
    setTimeout(() => this.stopTest(), CONFIG.testDuration);

    // Start monitoring
    this.startMonitoring();
  }

  startMonitoring() {
    console.log('📈 Starting performance monitoring...');
    
    const monitorInterval = setInterval(() => {
      if (!this.isRunning) {
        clearInterval(monitorInterval);
        return;
      }

      this.logMetrics();
      this.checkThresholds();
    }, 10000); // Every 10 seconds
  }

  logMetrics() {
    const elapsed = Date.now() - this.startTime;
    const uptime = Math.round(elapsed / 1000);
    
    // Calculate percentiles
    const apiP95 = this.calculatePercentile(metrics.apiResponseTimes, 95);
    const aiP95 = this.calculatePercentile(metrics.aiMoveTimes, 95);
    const errorRate = (metrics.errorCount / metrics.totalRequests) * 100;
    const connectionStability = (metrics.connectedSockets / (metrics.connectedSockets + metrics.disconnectedSockets)) * 100;

    console.log(`\n📊 LOAD TEST STATUS (${uptime}s elapsed):`);
    console.log(`   Active Players: ${this.players.filter(p => p.isConnected).length}/${this.players.length}`);
    console.log(`   Active Games: ${metrics.activeGames}`);
    console.log(`   API Response p95: ${apiP95.toFixed(0)}ms`);
    console.log(`   AI Move p95: ${aiP95.toFixed(0)}ms`);
    console.log(`   Error Rate: ${errorRate.toFixed(2)}%`);
    console.log(`   Connection Stability: ${connectionStability.toFixed(1)}%`);
    console.log(`   Errors: ${metrics.errorCount}/${metrics.totalRequests}`);

    // Memory monitoring (if available)
    if (process.memoryUsage) {
      const memUsage = process.memoryUsage();
      const memPercent = (memUsage.heapUsed / memUsage.heapLimit) * 100;
      console.log(`   Memory Usage: ${(memUsage.heapUsed / 1024 / 1024).toFixed(0)}MB (${memPercent.toFixed(1)}%)`);
    }
  }

  calculatePercentile(values, percentile) {
    if (values.length === 0) return 0;
    
    const sorted = values.slice().sort((a, b) => a - b);
    const index = Math.ceil((percentile / 100) * sorted.length) - 1;
    return sorted[index] || 0;
  }

  checkThresholds() {
    const apiP95 = this.calculatePercentile(metrics.apiResponseTimes, 95);
    const aiP95 = this.calculatePercentile(metrics.aiMoveTimes, 95);
    const errorRate = (metrics.errorCount / metrics.totalRequests) * 100;
    const connectionStability = (metrics.connectedSockets / (metrics.connectedSockets + metrics.disconnectedSockets)) * 100;

    let hasViolations = false;

    if (apiP95 > CONFIG.targets.apiResponseTimeP95) {
      console.log(`⚠️ API Response Time violation: ${apiP95.toFixed(0)}ms > ${CONFIG.targets.apiResponseTimeP95}ms`);
      hasViolations = true;
    }

    if (aiP95 > CONFIG.targets.aiMoveTimeP95) {
      console.log(`⚠️ AI Move Time violation: ${aiP95.toFixed(0)}ms > ${CONFIG.targets.aiMoveTimeP95}ms`);
      hasViolations = true;
    }

    if (errorRate > CONFIG.targets.errorRateMax) {
      console.log(`⚠️ Error Rate violation: ${errorRate.toFixed(2)}% > ${CONFIG.targets.errorRateMax}%`);
      hasViolations = true;
    }

    if (connectionStability < CONFIG.targets.connectionStability) {
      console.log(`⚠️ Connection Stability violation: ${connectionStability.toFixed(1)}% < ${CONFIG.targets.connectionStability}%`);
      hasViolations = true;
    }

    if (hasViolations) {
      console.log('🚨 Performance threshold violations detected!');
    }
  }

  async stopTest() {
    console.log('🛑 Stopping load test...');
    this.isRunning = false;

    // Disconnect all players
    for (const player of this.players) {
      player.disconnect();
    }

    // Generate final report
    setTimeout(() => this.generateReport(), 5000);
  }

  generateReport() {
    console.log('\n🏁 FINAL LOAD TEST REPORT');
    console.log('='.repeat(50));

    const totalTime = Date.now() - this.startTime;
    const apiP95 = this.calculatePercentile(metrics.apiResponseTimes, 95);
    const aiP95 = this.calculatePercentile(metrics.aiMoveTimes, 95);
    const errorRate = (metrics.errorCount / metrics.totalRequests) * 100;
    const connectionStability = (metrics.connectedSockets / (metrics.connectedSockets + metrics.disconnectedSockets)) * 100;

    console.log(`Test Duration: ${(totalTime / 1000).toFixed(0)}s`);
    console.log(`Total Players: ${this.players.length}`);
    console.log(`Concurrent Connections: ${metrics.connectedSockets}`);
    console.log(`Games Created: ${metrics.activeGames}`);
    console.log('');
    console.log('Performance Metrics:');
    console.log(`  API Response p95: ${apiP95.toFixed(0)}ms ${apiP95 <= CONFIG.targets.apiResponseTimeP95 ? '✅' : '❌'}`);
    console.log(`  AI Move p95: ${aiP95.toFixed(0)}ms ${aiP95 <= CONFIG.targets.aiMoveTimeP95 ? '✅' : '❌'}`);
    console.log(`  Error Rate: ${errorRate.toFixed(2)}% ${errorRate <= CONFIG.targets.errorRateMax ? '✅' : '❌'}`);
    console.log(`  Connection Stability: ${connectionStability.toFixed(1)}% ${connectionStability >= CONFIG.targets.connectionStability ? '✅' : '❌'}`);
    
    if (process.memoryUsage) {
      const memUsage = process.memoryUsage();
      const memPercent = (memUsage.heapUsed / memUsage.heapLimit) * 100;
      console.log(`  Memory Usage: ${memPercent.toFixed(1)}% ${memPercent <= CONFIG.targets.memoryUsageMax ? '✅' : '❌'}`);
    }

    // Overall result
    const passed = 
      apiP95 <= CONFIG.targets.apiResponseTimeP95 &&
      aiP95 <= CONFIG.targets.aiMoveTimeP95 &&
      errorRate <= CONFIG.targets.errorRateMax &&
      connectionStability >= CONFIG.targets.connectionStability;

    console.log('');
    console.log(`Overall Result: ${passed ? '✅ PASSED' : '❌ FAILED'}`);
    
    if (passed) {
      console.log('🎉 System successfully supports 1000+ concurrent players!');
    } else {
      console.log('⚠️ System requires optimization to support 1000+ players');
    }
  }
}

// Main execution
async function main() {
  console.log('🎯 Onchain Checkers - 1000+ Player Load Test');
  console.log('===========================================\n');

  const orchestrator = new LoadTestOrchestrator();
  
  try {
    await orchestrator.initialize();
    await orchestrator.startTest();
    
    // Keep process alive
    process.on('SIGINT', () => {
      console.log('\n🛑 Received SIGINT, stopping test...');
      orchestrator.stopTest();
      setTimeout(() => process.exit(0), 2000);
    });

  } catch (error) {
    console.error('💥 Load test failed:', error);
    process.exit(1);
  }
}

if (import.meta.url === `file://${process.argv[1]}`) {
  main();
}