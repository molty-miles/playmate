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
    reconnectionDelayMax: 5000,       // Max delay: 5 seconds (optimized for real-time gameplay)
    timeout: 10000,
    // Socket.IO implements exponential backoff automatically
    // Reconnection delays: 500ms → 1s → 2s → 4s → 5s → 5s → 5s (capped at 5s for better UX)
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
    // Distinguish between network and database errors
    const errorMessage = error.message.toLowerCase();

    if (errorMessage.includes("database") ||
        errorMessage.includes("timeout") ||
        errorMessage.includes("connection pool") ||
        errorMessage.includes("too many clients")) {
      console.error("🔴 Database connection issue:", error.message);
      console.warn("The game server is experiencing database connectivity issues. Retrying...");
    } else if (errorMessage.includes("unauthorized") || errorMessage.includes("auth")) {
      console.error("🔴 Authentication error:", error.message);
      console.warn("Authentication failed. Please reconnect your wallet.");
    } else {
      console.error("🔴 Socket connection error:", error.message);
      console.warn("Connection failed. Retrying...");
    }

    emitSocketChange();
  });

  socket.on("error", (error) => {
    // Handle specific socket errors with better context
    if (typeof error === "object" && error !== null) {
      const errorObj = error as { message?: string; type?: string };
      if (errorObj.type === "TransportError") {
        console.error("🔴 Network transport error:", errorObj.message || error);
      } else {
        console.error("🔴 Socket error:", error);
      }
    } else {
      console.error("🔴 Socket error:", error);
    }
  });

  // Heartbeat mechanism - respond to server pings
  socket.on("ping" as any, () => {
    if (socket) {
      socket.emit("pong" as any);
    }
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
