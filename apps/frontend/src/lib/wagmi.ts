import { createConfig } from "@privy-io/wagmi";
import { http } from "wagmi";
import { base, baseSepolia } from "wagmi/chains";

const chainId = Number(process.env.NEXT_PUBLIC_CHAIN_ID) || 84532;
const chain = chainId === 8453 ? base : baseSepolia;

// Using @privy-io/wagmi createConfig to properly sync Privy embedded wallets with wagmi
// This ensures social login users (Google, Twitter, etc.) have their embedded wallet
// properly recognized by wagmi's useAccount() hook
export const config = createConfig({
  chains: [base, baseSepolia],
  transports: {
    [base.id]: http(process.env.NEXT_PUBLIC_RPC_URL, {
      // Increase timeout for transaction receipt polling
      timeout: 60_000, // 60 seconds
    }),
    [baseSepolia.id]: http(process.env.NEXT_PUBLIC_RPC_URL, {
      // Increase timeout for transaction receipt polling
      timeout: 60_000, // 60 seconds
    }),
  },
  ssr: true, // Enable SSR support to prevent hydration errors
});

