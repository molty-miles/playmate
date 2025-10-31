"use client";

import { useEffect, useState } from "react";
import type { ComponentType, SVGProps } from "react";
import type { Game } from "@onchain-checkers/shared-types";
import { useAccount, useDisconnect } from "wagmi";

import { Lobby } from "@/components/Lobby";
import { GameRoom } from "@/components/GameRoom";
import { Dashboard } from "@/components/Dashboard";
import { ActiveGames } from "@/components/ActiveGames";
import { FreePlayLobby } from "@/components/FreePlayLobby";
import { ConnectWallet } from "@/components/ConnectWallet";
import { useTheme } from "@/lib/ThemeContext";
import { useExistingSocket } from "@/lib/useSocket";
import { disconnectSocket } from "@/lib/socket";
import { Button } from "@/components/ui/button";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { cn } from "@/lib/utils";
import {
  BarChart3,
  Check,
  Copy,
  Gamepad2,
  LogOut,
  MoonStar,
  Sparkles,
  SunMedium,
  UsersRound,
  Wallet,
} from "lucide-react";

type View = "play" | "practice" | "active" | "stats" | "game";
type LobbyView = Exclude<View, "game">;

type NavItem = {
  value: LobbyView;
  label: string;
  icon: ComponentType<SVGProps<SVGSVGElement>>;
};

const NAV_ITEMS: NavItem[] = [
  { value: "play", label: "Play", icon: Gamepad2 },
  { value: "practice", label: "Practice", icon: Sparkles },
  { value: "active", label: "Active", icon: UsersRound },
  { value: "stats", label: "Stats", icon: BarChart3 },
];

export default function Home() {
  const { address, isConnected } = useAccount();
  const { disconnect } = useDisconnect();
  const { theme, toggleTheme } = useTheme();
  const { socket } = useExistingSocket();
  const [currentView, setCurrentView] = useState<View>("play");
  const [currentGameId, setCurrentGameId] = useState<string | null>(null);
  const [copyState, setCopyState] = useState<"idle" | "copied">("idle");

  useEffect(() => {
    if (!socket) return;

    const handleGameMatched = (game: Game) => {
      setCurrentGameId(game.id);
      setCurrentView("game");
    };

    socket.on("game_matched", handleGameMatched);

    return () => {
      socket.off("game_matched", handleGameMatched);
    };
  }, [socket]);

  const handleGameCreated = (gameId: string) => {
    setCurrentGameId(gameId);
    setCurrentView("game");
  };

  const handleGameJoined = (gameId: string) => {
    setCurrentGameId(gameId);
    setCurrentView("game");
  };

  const handleBackToLobby = () => {
    setCurrentGameId(null);
    setCurrentView("play");
  };

  const handleLogout = () => {
    setCurrentGameId(null);
    setCurrentView("play");
    disconnect();
    disconnectSocket();
  };

  const handleCopyAddress = async () => {
    if (!address) return;

    try {
      await navigator.clipboard.writeText(address);
      setCopyState("copied");
      setTimeout(() => setCopyState("idle"), 1500);
    } catch (error) {
      console.error("Failed to copy address", error);
    }
  };

  const truncatedAddress = address
    ? `${address.slice(0, 4)}…${address.slice(-4)}`
    : "Wallet";

  const nextThemeLabel = theme === "retro" ? "Aqua" : "Retro";

  // Generate avatar fallback from address
  const avatarFallback = address ? address.slice(2, 4).toUpperCase() : "??";
  
  /**
   * Farcaster Profile Picture Integration
   * TODO: Replace null with actual Farcaster profile picture URL
   * 
   * When Farcaster authentication is implemented:
   * 1. Fetch user's Farcaster profile from backend API
   * 2. Extract profile picture URL from Farcaster user data
   * 3. Use it here: const farcasterProfilePicture = userProfile?.pfp_url
   * 
   * For non-Farcaster users, this will remain null and show the fallback avatar
   * with the address initials instead.
   */
  const farcasterProfilePicture = null;

  if (!isConnected) {
    return (
      <div
        className="min-h-screen flex items-center justify-center p-4"
        style={{ background: "var(--bg-primary)" }}
      >
        <Card className="w-full max-w-md border border-[var(--glass-border)]">
          <CardHeader className="space-y-2 text-center">
            <CardTitle className="text-3xl" style={{ color: "var(--text-primary)" }}>
              Onchain Checkers
            </CardTitle>
            <CardDescription>Stake. Play. Win.</CardDescription>
          </CardHeader>
          <CardContent>
            <ConnectWallet />
          </CardContent>
        </Card>
      </div>
    );
  }

  return (
    <div className="min-h-screen w-full overflow-x-hidden" style={{ background: "var(--bg-primary)" }}>
      <header className="sticky top-0 z-30 border-b border-[var(--glass-border)] bg-[var(--bg-overlay)]/60 backdrop-blur-2xl">
        <div className="w-full max-w-7xl mx-auto flex flex-col gap-3 px-3 py-3 md:px-6 md:py-4 md:flex-row md:items-center md:justify-between">
          <div className="flex items-center justify-between gap-6 md:w-auto">
            <div>
              <h1 className="text-lg font-display font-semibold text-white md:text-xl">
                Onchain Checkers
              </h1>
              <p className="text-xs md:text-sm" style={{ color: "var(--text-secondary)" }}>
                Stake. Play. Win.
              </p>
            </div>

            <div className="flex items-center gap-2 md:hidden">
              <Button
                variant="glass"
                size="icon"
                onClick={toggleTheme}
                title={`Switch to ${nextThemeLabel} theme`}
              >
                {theme === "retro" ? <SunMedium className="h-4 w-4" /> : <MoonStar className="h-4 w-4" />}
              </Button>

              <DropdownMenu>
                <DropdownMenuTrigger asChild>
                  <Button variant="glass" size="md" className="gap-2">
                    <Avatar className="h-6 w-6">
                      <AvatarImage src={farcasterProfilePicture || undefined} alt={truncatedAddress} />
                      <AvatarFallback className="text-xs font-bold text-white">
                        {avatarFallback}
                      </AvatarFallback>
                    </Avatar>
                    <span className="font-mono text-xs">{truncatedAddress}</span>
                  </Button>
                </DropdownMenuTrigger>
                <DropdownMenuContent align="end" className="w-64 bg-[var(--popover)] border-[var(--glass-border)]">
                  <DropdownMenuLabel className="text-white">Connected Wallet</DropdownMenuLabel>
                  <div className="px-3 pb-2 text-xs" style={{ color: "var(--text-secondary)" }}>
                    <p className="font-mono text-sm text-white break-all">
                      {address}
                    </p>
                  </div>
                  <DropdownMenuSeparator className="bg-white/20" />
                  <DropdownMenuItem
                    onSelect={(event) => {
                      event.preventDefault();
                      handleCopyAddress();
                    }}
                    className="gap-2 text-white hover:bg-white/10 cursor-pointer"
                  >
                    {copyState === "copied" ? <Check className="h-4 w-4" /> : <Copy className="h-4 w-4" />}
                    <span>{copyState === "copied" ? "Copied!" : "Copy address"}</span>
                  </DropdownMenuItem>
                  <DropdownMenuItem
                    onSelect={(event) => {
                      event.preventDefault();
                      handleLogout();
                    }}
                    className="gap-2 text-red-400 hover:text-red-300 hover:bg-red-500/10 cursor-pointer font-semibold"
                  >
                    <LogOut className="h-4 w-4" />
                    <span>Log out</span>
                  </DropdownMenuItem>
                </DropdownMenuContent>
              </DropdownMenu>
            </div>
          </div>

          <div className="hidden md:flex md:flex-1 md:items-center md:justify-end md:gap-3">
            <Tabs
              value={currentView === "game" ? "play" : currentView}
              onValueChange={(value) => setCurrentView(value as View)}
              className="hidden md:block"
            >
              <TabsList className="bg-white/10">
                {NAV_ITEMS.map(({ value, label, icon: Icon }) => (
                  <TabsTrigger key={value} value={value} className="gap-2">
                    <Icon className="h-4 w-4" />
                    <span>{label}</span>
                  </TabsTrigger>
                ))}
              </TabsList>
            </Tabs>

            <Button
              variant="glass"
              size="icon"
              onClick={toggleTheme}
              title={`Switch to ${nextThemeLabel} theme`}
            >
              {theme === "retro" ? <SunMedium className="h-4 w-4" /> : <MoonStar className="h-4 w-4" />}
            </Button>

            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <Button variant="glass" className="gap-2">
                  <Avatar className="h-8 w-8">
                    <AvatarImage src={farcasterProfilePicture || undefined} alt={truncatedAddress} />
                    <AvatarFallback className="text-xs font-bold text-white">
                      {avatarFallback}
                    </AvatarFallback>
                  </Avatar>
                  <span className="hidden sm:inline font-mono">{truncatedAddress}</span>
                  <span className="sm:hidden font-mono">{address?.slice(-4)}</span>
                </Button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end" className="w-64 bg-[var(--popover)] border-[var(--glass-border)]">
                <DropdownMenuLabel className="text-white">Connected Wallet</DropdownMenuLabel>
                <div className="px-3 pb-2 text-xs" style={{ color: "var(--text-secondary)" }}>
                  <p className="font-mono text-sm text-white break-all">
                    {address}
                  </p>
                </div>
                <DropdownMenuSeparator className="bg-white/20" />
                <DropdownMenuItem
                  onSelect={(event) => {
                    event.preventDefault();
                    handleCopyAddress();
                  }}
                  className="gap-2 text-white hover:bg-white/10 cursor-pointer"
                >
                  {copyState === "copied" ? <Check className="h-4 w-4" /> : <Copy className="h-4 w-4" />}
                  <span>{copyState === "copied" ? "Copied!" : "Copy address"}</span>
                </DropdownMenuItem>
                <DropdownMenuItem
                  onSelect={(event) => {
                    event.preventDefault();
                    handleLogout();
                  }}
                  className="gap-2 text-red-400 hover:text-red-300 hover:bg-red-500/10 cursor-pointer font-semibold"
                >
                  <LogOut className="h-4 w-4" />
                  <span>Log out</span>
                </DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>
          </div>
        </div>
      </header>

      <main className="w-full max-w-7xl mx-auto px-3 py-4 pb-24 md:px-6 md:py-6 md:pb-12">
        {currentView === "play" && (
          <Lobby onGameCreated={handleGameCreated} onGameJoined={handleGameJoined} />
        )}
        {currentView === "practice" && <FreePlayLobby onGameCreated={handleGameCreated} />}
        {currentView === "active" && <ActiveGames onGameJoined={handleGameJoined} />}
        {currentView === "stats" && <Dashboard />}
        {currentView === "game" && currentGameId && (
          <GameRoom key={currentGameId} gameId={currentGameId} onBack={handleBackToLobby} />
        )}
      </main>

      <nav className="md:hidden fixed bottom-0 left-0 right-0 z-40 border-t border-[var(--glass-border)] bg-[var(--bg-overlay)]/70 backdrop-blur-2xl">
        <div className="flex items-center justify-around px-2 py-2">
          {NAV_ITEMS.map(({ value, label, icon: Icon }) => {
            const active = currentView === value || (currentView === "game" && value === "play");
            return (
              <Button
                key={value}
                variant={active ? "glass" : "ghost"}
                size="sm"
                className={cn(
                  "flex h-auto flex-col items-center gap-1 rounded-xl px-3 py-2 text-xs font-semibold",
                  active ? "bg-white/20 text-white shadow-lg" : "text-[var(--text-secondary)]"
                )}
                onClick={() => setCurrentView(value)}
              >
                <Icon
                  className={cn(
                    "h-5 w-5",
                    active ? "text-white" : "text-[var(--text-secondary)]"
                  )}
                />
                <span
                  className={cn(
                    "text-xs",
                    active ? "text-white" : "text-[var(--text-secondary)]"
                  )}
                >
                  {label}
                </span>
              </Button>
            );
          })}
        </div>
      </nav>
    </div>
  );
}
