/**
 * K6 Load Test: 1000 Concurrent Players on Checkers Game Backend
 * 
 * Hardware Target: Railway 8GB RAM, 8 vCPU
 * 
 * Test Scenarios:
 * 1. Ramp-up: 0 → 1000 users over 2 minutes
 * 2. Sustained: 1000 users for 5 minutes
 * 3. Ramp-down: 1000 → 0 users over 1 minute
 * 
 * Usage:
 *   k6 run --out json=results.json 1000-players-test.js
 * 
 * Metrics to monitor:
 * - Socket connection time
 * - API response times
 * - Move submission latency
 * - Memory usage
 * - Error rate
 */

import { check, sleep, group } from 'k6';
import http from 'k6/http';
import ws from 'k6/ws';
import { Counter, Trend, Rate } from 'k6/metrics';

// Custom metrics
const socketConnectionTime = new Trend('socket_connection_time');
const gameCreationTime = new Trend('game_creation_time');
const moveSubmissionTime = new Trend('move_submission_time');
const apiResponseTime = new Trend('api_response_time');
const socketErrors = new Counter('socket_errors');
const socketConnectionSuccess = new Rate('socket_connection_success');

// Test configuration
export const options = {
  stages: [
    { duration: '2m', target: 1000 },  // Ramp-up to 1000 users
    { duration: '5m', target: 1000 },  // Stay at 1000 users
    { duration: '1m', target: 0 },     // Ramp-down to 0 users
  ],
  thresholds: {
    // Success rate must be > 95%
    'socket_connection_success': ['rate>0.95'],
    // 95% of socket connections must complete < 2s
    'socket_connection_time': ['p(95)<2000'],
    // 95% of API requests must complete < 500ms
    'api_response_time': ['p(95)<500'],
    // 95% of game creation must complete < 1s
    'game_creation_time': ['p(95)<1000'],
    // 95% of moves must complete < 300ms
    'move_submission_time': ['p(95)<300'],
    // Error rate must be < 5%
    'socket_errors': ['count<50'], // Max 50 errors across all VUs
  },
};

// Environment variables (configure for your deployment)
const BASE_URL = __ENV.BASE_URL || 'http://localhost:3001';
const WS_URL = __ENV.WS_URL || 'ws://localhost:3001';

// Sample wallet addresses for testing (in production, generate unique ones)
function generateWalletAddress() {
  const randomHex = Math.random().toString(16).substring(2, 42).padEnd(40, '0');
  return `0x${randomHex}`;
}

function generateFarcasterId() {
  return `fid-${Math.floor(Math.random() * 1000000)}`;
}

export default function () {
  const walletAddress = generateWalletAddress();
  const farcasterId = generateFarcasterId();
  
  group('User Authentication', () => {
    // Create or get user
    const userPayload = JSON.stringify({
      farcaster_id: farcasterId,
      wallet_address: walletAddress,
    });

    const start = Date.now();
    const res = http.post(`${BASE_URL}/api/users`, userPayload, {
      headers: { 'Content-Type': 'application/json' },
    });
    apiResponseTime.add(Date.now() - start);

    check(res, {
      'user created/retrieved': (r) => r.status === 200,
      'has user id': (r) => JSON.parse(r.body).data.id !== undefined,
    });
  });

  group('Health Check', () => {
    const start = Date.now();
    const res = http.get(`${BASE_URL}/api/metrics/health`);
    apiResponseTime.add(Date.now() - start);

    check(res, {
      'health check OK': (r) => r.status === 200,
      'memory healthy': (r) => {
        const body = JSON.parse(r.body);
        return body.checks?.memory?.status === 'ok';
      },
    });
  });

  group('Socket.IO Connection & Game Simulation', () => {
    const socketStart = Date.now();
    
    const url = `${WS_URL}/socket.io/?EIO=4&transport=websocket`;
    
    const res = ws.connect(url, {
      headers: {
        'x-wallet-address': walletAddress,
      },
    }, function (socket) {
      socketConnectionTime.add(Date.now() - socketStart);
      socketConnectionSuccess.add(1);

      let sessionReceived = false;
      let gameId = null;

      // Handle incoming messages
      socket.on('message', (data) => {
        try {
          // Socket.IO protocol: messages start with event type
          if (data.includes('"session"')) {
            sessionReceived = true;
          }
          if (data.includes('"game_created"')) {
            const match = data.match(/"id":"([^"]+)"/);
            if (match) {
              gameId = match[1];
            }
          }
        } catch (e) {
          socketErrors.add(1);
        }
      });

      socket.on('error', (e) => {
        console.error('Socket error:', e);
        socketErrors.add(1);
        socketConnectionSuccess.add(0);
      });

      // Wait for session
      sleep(0.5);

      if (!sessionReceived) {
        console.warn('Session not received');
        socketErrors.add(1);
        return;
      }

      // Create a free-play game (no blockchain interaction needed)
      const gameStart = Date.now();
      const createGameMsg = JSON.stringify([
        'create_game',
        {
          rule_type: 'american',
          game_mode: 'free_play',
          matchmaking_type: 'auto',
          ai_difficulty: 'easy',
          stake: '0',
        },
      ]);
      
      socket.send(`42${createGameMsg}`);
      gameCreationTime.add(Date.now() - gameStart);

      // Wait for game creation response
      sleep(1);

      if (gameId) {
        // Make a move
        const moveStart = Date.now();
        const moveMsg = JSON.stringify([
          'make_move',
          {
            game_id: gameId,
            move: {
              from: { row: 5, col: 0 },
              to: { row: 4, col: 1 },
            },
          },
        ]);
        
        socket.send(`42${moveMsg}`);
        moveSubmissionTime.add(Date.now() - moveStart);

        // Wait for move response
        sleep(0.5);
      }

      // Keep connection alive for a bit to simulate real gameplay
      sleep(Math.random() * 3 + 2); // 2-5 seconds

      socket.close();
    });

    check(res, {
      'websocket connection successful': (r) => r && r.status === 101,
    });
  });

  // Think time between iterations (simulate real user behavior)
  sleep(Math.random() * 2 + 1); // 1-3 seconds
}

/**
 * Setup function - runs once before all VUs start
 */
export function setup() {
  console.log('🚀 Starting load test for 1000 concurrent players');
  console.log(`📡 Target: ${BASE_URL}`);
  console.log(`🔌 WebSocket: ${WS_URL}`);
  
  // Verify backend is ready
  const healthCheck = http.get(`${BASE_URL}/health`);
  if (healthCheck.status !== 200) {
    throw new Error('Backend health check failed - is the server running?');
  }
  
  console.log('✅ Backend is ready');
  return { startTime: new Date().toISOString() };
}

/**
 * Teardown function - runs once after all VUs complete
 */
export function teardown(data) {
  console.log('🏁 Load test completed');
  console.log(`⏱️  Started at: ${data.startTime}`);
  console.log(`⏱️  Ended at: ${new Date().toISOString()}`);
}
