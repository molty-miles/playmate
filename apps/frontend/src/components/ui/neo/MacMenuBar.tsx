import React, { useEffect, useState } from "react";
import { cn } from "@/lib/utils";
import { useAccount, useDisconnect } from "wagmi";
import { usePrivyAuth } from "@/lib/usePrivyAuth";
import { Wifi, Volume2, Moon, Sun, Wallet, Apple } from "lucide-react";
import Image from "next/image";

export const MacMenuBar: React.FC = () => {
  const { address, isConnected } = useAccount();
  const { user, ensureWalletConnected: privyLogin } = usePrivyAuth();
  const [time, setTime] = useState<string>("");

  useEffect(() => {
    const updateTime = () => {
      const now = new Date();
      setTime(
        now.toLocaleTimeString("en-US", {
          hour: "numeric",
          minute: "2-digit",
          hour12: true,
        })
      );
    };
    updateTime();
    const interval = setInterval(updateTime, 1000);
    return () => clearInterval(interval);
  }, []);

  const truncatedAddress = address
    ? `${address.slice(0, 6)}...${address.slice(-4)}`
    : "Wallet";

  return (
    <div className="fixed top-0 left-0 right-0 z-50 flex h-10 w-full items-center justify-between border-b-2 border-neo-black bg-neo-white px-4 font-mono text-sm shadow-neo-sm">
      {/* Left: Logo & Menu */}
      <div className="flex items-center gap-6">
        <div className="flex items-center gap-2 font-bold uppercase tracking-tight">
          <div className="h-6 w-6 relative">
             <Image src="/logo.png" alt="Logo" fill className="object-contain" />
          </div>
          <span className="hidden sm:inline-block">Playmate OS</span>
        </div>
        <nav className="hidden md:flex gap-4">
          <button className="hover:underline hover:bg-neo-black hover:text-neo-white px-2 py-0.5 transition-colors">File</button>
          <button className="hover:underline hover:bg-neo-black hover:text-neo-white px-2 py-0.5 transition-colors">Edit</button>
          <button className="hover:underline hover:bg-neo-black hover:text-neo-white px-2 py-0.5 transition-colors">Special</button>
        </nav>
      </div>

      {/* Right: System Tray */}
      <div className="flex items-center gap-4">
        {isConnected ? (
          <div className="flex items-center gap-2 border-l-2 border-neo-black pl-4">
            <Wallet className="h-4 w-4" />
            <span className="uppercase">{truncatedAddress}</span>
          </div>
        ) : (
          <button
            onClick={privyLogin}
            className="flex items-center gap-2 border-l-2 border-neo-black pl-4 hover:bg-neo-platinum px-2 transition-colors uppercase font-bold"
          >
            Connect
          </button>
        )}
        
        <div className="flex items-center gap-2 border-l-2 border-neo-black pl-4">
            <Volume2 className="h-4 w-4" />
        </div>

        <div className="flex items-center gap-2 border-l-2 border-neo-black pl-4 min-w-[80px] justify-center">
          <span>{time}</span>
        </div>
      </div>
    </div>
  );
};
