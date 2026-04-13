"use client";

import { create } from "zustand";
import { Socket } from "socket.io-client";
import type { ServerToClientEvents, ClientToServerEvents } from "@playmate/shared-types";

type TypedSocket = Socket<ServerToClientEvents, ClientToServerEvents>;

interface SocketStore {
  socket: TypedSocket | null;
  isConnected: boolean;
  error: Error | null;
  setSocket: (socket: TypedSocket | null) => void;
  setConnected: (connected: boolean) => void;
  setError: (error: Error | null) => void;
  reset: () => void;
}

export const useSocketStore = create<SocketStore>((set) => ({
  socket: null,
  isConnected: false,
  error: null,
  setSocket: (socket) => set({ socket }),
  setConnected: (isConnected) => set({ isConnected }),
  setError: (error) => set({ error }),
  reset: () => set({ socket: null, isConnected: false, error: null }),
}));
