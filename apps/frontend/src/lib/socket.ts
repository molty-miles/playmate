import { io, Socket } from "socket.io-client";
import type {
  ServerToClientEvents,
  ClientToServerEvents,
} from "@onchain-checkers/shared-types";

type TypedSocket = Socket<ServerToClientEvents, ClientToServerEvents>;

let socket: TypedSocket | null = null;

// Event emitter for socket state changes
const socketEventTarget = typeof EventTarget !== 'undefined' ? new EventTarget() : null;

export type SocketChangeEvent = CustomEvent<{
  socket: TypedSocket | null;
  connected: boolean;
}>;

/**
 * Subscribe to socket changes
 */
export function onSocketChange(callback: (event: SocketChangeEvent) => void): () => void {
  if (!socketEventTarget) return () => {};

  const handler = callback as EventListener;
  socketEventTarget.addEventListener('socket-change', handler);

  return () => {
    socketEventTarget.removeEventListener('socket-change', handler);
  };
}

/**
 * Emit socket change event
 */
function emitSocketChange() {
  if (!socketEventTarget) return;

  const event = new CustomEvent('socket-change', {
    detail: {
      socket,
      connected: socket?.connected ?? false,
    },
  });
  socketEventTarget.dispatchEvent(event);
}

export interface SocketAuthData {
  farcaster_id: string | null;
  wallet_address: string | null;
  username?: string;
  display_name?: string;
  pfp_url?: string;
}

/**
 * Initialize Socket.IO connection with authentication
 */
export function initializeSocket(auth: SocketAuthData): TypedSocket {
  if (socket?.connected) {
    return socket;
  }

  const SOCKET_URL =
    process.env.NEXT_PUBLIC_SOCKET_URL || "http://localhost:3001";

  socket = io(SOCKET_URL, {
    auth,
    autoConnect: true,
    reconnection: true,
    reconnectionAttempts: 10,
    reconnectionDelay: 500,           // Initial delay: 500ms
    reconnectionDelayMax: 30000,      // Max delay: 30 seconds (increased from 3s for better exponential backoff)
    timeout: 10000,
    // Socket.IO implements exponential backoff automatically
    // Reconnection delays: 500ms → 1s → 2s → 4s → 8s → 16s → 30s (capped)
  });

  // Connection events
  socket.on("connect", () => {
    console.log("✅ Socket connected:", socket?.id);
    emitSocketChange();
  });

  socket.on("disconnect", (reason) => {
    console.log("❌ Socket disconnected:", reason);
    emitSocketChange();
  });

  socket.on("connect_error", (error) => {
    console.error("Socket connection error:", error.message);
    emitSocketChange();
  });

  socket.on("error", (error) => {
    console.error("Socket error:", error);
  });

  // Emit initial socket change
  emitSocketChange();

  return socket;
}

/**
 * Get the current socket instance
 */
export function getSocket(): TypedSocket | null {
  return socket;
}

/**
 * Disconnect the socket
 */
export function disconnectSocket(): void {
  if (socket) {
    socket.disconnect();
    socket = null;
    emitSocketChange();
  }
}

/**
 * Check if socket is connected
 */
export function isSocketConnected(): boolean {
  return socket?.connected ?? false;
}
