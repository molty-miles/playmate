"use client";

import { useEffect, useState } from "react";
import { Socket } from "socket.io-client";
import {
  initializeSocket,
  getSocket,
  disconnectSocket,
  isSocketConnected,
  onSocketChange,
  SocketAuthData,
} from "./socket";
import type {
  ServerToClientEvents,
  ClientToServerEvents,
} from "@onchain-checkers/shared-types";

type TypedSocket = Socket<ServerToClientEvents, ClientToServerEvents>;

export function useSocket(auth?: SocketAuthData) {
  const [socket, setSocket] = useState<TypedSocket | null>(null);
  const [isConnected, setIsConnected] = useState(false);

  useEffect(() => {
    // Only initialize if we have auth data
    if (!auth) {
      return;
    }

    // Check if auth credentials changed - if so, disconnect old socket
    const currentSocket = getSocket();
    if (currentSocket && currentSocket.connected) {
      const currentAuth = currentSocket.auth as SocketAuthData;
      if (currentAuth.farcaster_id !== auth.farcaster_id ||
          currentAuth.wallet_address !== auth.wallet_address) {
        console.log("Auth credentials changed, disconnecting old socket");
        disconnectSocket();
      }
    }

    const socketInstance = initializeSocket(auth);
    setSocket(socketInstance);

    // Update connection state
    const updateConnectionState = () => {
      setIsConnected(isSocketConnected());
    };

    socketInstance.on("connect", updateConnectionState);
    socketInstance.on("disconnect", updateConnectionState);

    // Initial state
    updateConnectionState();

    // Cleanup on unmount
    return () => {
      socketInstance.off("connect", updateConnectionState);
      socketInstance.off("disconnect", updateConnectionState);
      // Don't disconnect here - let the socket persist across component remounts
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [auth?.farcaster_id, auth?.wallet_address]);

  return {
    socket,
    isConnected,
    disconnect: disconnectSocket,
  };
}

/**
 * Hook to get socket without initializing (for components that need access but not ownership)
 */
export function useExistingSocket() {
  const [socket, setSocket] = useState<TypedSocket | null>(getSocket());
  const [isConnected, setIsConnected] = useState(isSocketConnected());

  useEffect(() => {
    // Event-based socket updates (no polling!)
    const unsubscribe = onSocketChange((event) => {
      const { socket: newSocket, connected } = event.detail;
      setSocket(newSocket);
      setIsConnected(connected);
    });

    // Initial sync
    const currentSocket = getSocket();
    setSocket(currentSocket);
    setIsConnected(isSocketConnected());

    return () => {
      unsubscribe();
    };
  }, []);

  return {
    socket,
    isConnected,
  };
}
