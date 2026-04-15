"use client";

import { create } from "zustand";
import { Socket } from "socket.io-client";
import type { ServerToClientEvents, ClientToServerEvents } from "@playmate/shared-types";

type TypedSocket = Socket<ServerToClientEvents, ClientToServerEvents>;

interface SocketStore {
  socket: TypedSocket | null;
  isConnected: boolean;
  isVerified: boolean;
  error: Error | null;
  requestSignature: (() => Promise<string | undefined>) | null;
  setSocket: (socket: TypedSocket | null) => void;
  setConnected: (connected: boolean) => void;
  setVerified: (verified: boolean) => void;
  setError: (error: Error | null) => void;
  setRequestSignature: (fn: (() => Promise<string | undefined>) | null) => void;
  reset: () => void;
}

export const useSocketStore = create<SocketStore>((set) => ({
  socket: null,
  isConnected: false,
  isVerified: false,
  error: null,
  requestSignature: null,
  setSocket: (socket) => set({ socket }),
  setConnected: (isConnected) => set({ isConnected }),
  setVerified: (isVerified) => set({ isVerified }),
  setError: (error) => set({ error }),
  setRequestSignature: (requestSignature) => set({ requestSignature }),
  reset: () => set({ socket: null, isConnected: false, isVerified: false, error: null, requestSignature: null }),
}));
