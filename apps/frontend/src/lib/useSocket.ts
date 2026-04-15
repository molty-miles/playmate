"use client";

import { useEffect, useRef } from "react";
import {
  initializeSocket,
  getSocket,
  disconnectSocket,
  isSocketConnected,
  onSocketStateChange,
  SocketAuthData,
  getSocketManagerInstance,
} from "./socket";
import { useSocketStore } from "@/stores/socketStore";

export function useSocket(auth?: SocketAuthData) {
  const { socket, isConnected, error, setSocket, setConnected, setError } =
    useSocketStore();
  const unsubscribeRef = useRef<(() => void) | null>(null);

  useEffect(() => {
    // Only initialize if we have auth data
    if (!auth) {
      return;
    }

    let isMounted = true;

    const setupSocket = async () => {
      try {
        // Check if auth credentials changed - if so, disconnect old socket
        const currentSocket = getSocket();
        if (currentSocket) {
          const currentAuth = currentSocket.auth as SocketAuthData;
          if (
            currentAuth.farcaster_id !== auth.farcaster_id ||
            currentAuth.wallet_address !== auth.wallet_address ||
            currentAuth.wallet_signature !== auth.wallet_signature ||
            currentAuth.wallet_signature_message !== auth.wallet_signature_message ||
            currentAuth.turnstile_token !== auth.turnstile_token
          ) {
            console.log("Auth credentials changed, disconnecting old socket");
            disconnectSocket();
          }
        }

        // Initialize new socket
        const socketInstance = await initializeSocket(auth);
        if (!isMounted) return;

        if (socketInstance) {
          setSocket(socketInstance);
          setConnected(isSocketConnected());
          setError(null);
        } else {
          setSocket(null);
          setConnected(false);
          setError(new Error("Failed to initialize socket connection"));
        }

        // Subscribe to manager state changes for real-time updates
        if (unsubscribeRef.current) {
          unsubscribeRef.current();
        }

        unsubscribeRef.current = onSocketStateChange((state) => {
          if (isMounted) {
            setConnected(state.connected);
            if (state.lastError) {
              setError(state.lastError);
            }
          }
        });
      } catch (err) {
        if (isMounted) {
          const socketError =
            err instanceof Error ? err : new Error(String(err));
          setError(socketError);
          console.error("Failed to initialize socket:", socketError);
        }
      }
    };

    setupSocket();

    // Cleanup on unmount
    return () => {
      isMounted = false;
      if (unsubscribeRef.current) {
        unsubscribeRef.current();
      }
      // Don't disconnect here - let the socket persist across component remounts
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [
    auth?.farcaster_id,
    auth?.wallet_address,
    auth?.wallet_signature,
    auth?.wallet_signature_message,
    auth?.turnstile_token,
  ]);

  return {
    socket,
    isConnected,
    error,
    disconnect: disconnectSocket,
  };
}

/**
 * Hook to get socket without initializing (for components that need access but not ownership)
 */
export function useExistingSocket() {
  const { socket, isConnected, error, setSocket, setConnected, setError } =
    useSocketStore();
  const unsubscribeRef = useRef<(() => void) | null>(null);

  useEffect(() => {
    // Event-based socket updates (no polling!)
    unsubscribeRef.current = onSocketStateChange((state) => {
      setSocket(state.socket);
      setConnected(state.connected);
      if (state.lastError) {
        setError(state.lastError);
      }
    });

    // Initial sync
    setSocket(getSocket());
    setConnected(isSocketConnected());

    const manager = getSocketManagerInstance();
    if (manager && "getState" in manager) {
      const state = (manager as any).getState();
      if (state?.lastError) {
        setError(state.lastError);
      }
    }

    return () => {
      if (unsubscribeRef.current) {
        unsubscribeRef.current();
      }
    };
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  return {
    socket,
    isConnected,
    error,
  };
}
