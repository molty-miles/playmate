"use client";

import { createConfig, http } from "wagmi";
import { base, baseSepolia } from "wagmi/chains";
import { farcasterMiniApp } from "@farcaster/miniapp-wagmi-connector";

const chainId = Number(process.env.NEXT_PUBLIC_CHAIN_ID) || 84532;

/**
 * Wagmi config specifically for Farcaster MiniApp context.
 * Uses the Farcaster MiniApp connector instead of Privy/WalletConnect.
 * This avoids CSP violations that occur when WalletConnect tries to
 * connect to explorer-api.walletconnect.com from within Farcaster's iframe.
 */
export const farcasterWagmiConfig = createConfig({
    chains: [base, baseSepolia],
    connectors: [farcasterMiniApp()],
    transports: {
        [base.id]: http(process.env.NEXT_PUBLIC_RPC_URL, {
            timeout: 60_000,
        }),
        [baseSepolia.id]: http(process.env.NEXT_PUBLIC_RPC_URL, {
            timeout: 60_000,
        }),
    },
    ssr: true,
});
