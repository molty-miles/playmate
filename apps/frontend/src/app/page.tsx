"use client";

import { useEffect, useState } from "react";
import type { ComponentType, SVGProps } from "react";
import type { Game } from "@onchain-checkers/shared-types";
import { useAccount, useDisconnect } from "wagmi";
import Link from "next/link";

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

  const nextThemeLabel = theme === "light" ? "Dark" : "Light";

  // Generate avatar fallback from address
  const avatarFallback = address ? address.slice(2, 4).toUpperCase() : "??";
  const isGameScreen = currentView === "game";
  const isDarkNavScreen = currentView === "stats" || isGameScreen;
  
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
      <div className="min-h-screen flex items-center justify-center bg-[color:var(--bg-primary)] px-4">
        <Card className="w-full max-w-md">
          <CardHeader className="space-y-2 text-center">
            <CardTitle className="text-3xl">Onchain Checkers</CardTitle>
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
    <div
      className={cn(
        "min-h-screen w-full overflow-x-hidden bg-[color:var(--bg-primary)]",
        isGameScreen && "bg-[#12091A]"
      )}
    >
      <header className="sticky top-0 z-30 border-b border-[color:var(--nav-border)] bg-[color:var(--nav-bg)] backdrop-blur-xl">
        <div className="w-full max-w-7xl mx-auto flex flex-col gap-3 px-4 py-3 md:px-6 md:py-4 md:flex-row md:items-center md:justify-between">
          <div className="flex items-center justify-between gap-4 md:w-auto">
            <Link
              href="/"
              onClick={(event) => {
                event.preventDefault();
                handleBackToLobby();
              }}
              className="block space-y-0.5 rounded-lg text-left transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[color:var(--focus-ring)] focus-visible:ring-offset-2 focus-visible:ring-offset-[color:var(--surface-base)]"
              title="Return to Play"
            >
              <h1 className="text-lg font-semibold text-[color:var(--text-primary)] transition-colors hover:text-[color:var(--text-accent)] md:text-xl">
                Onchain Checkers
              </h1>
              <p className="text-xs md:text-sm text-[color:var(--text-muted)]">
                Stake. Play. Win.
              </p>
            </Link>

            <div className="flex items-center gap-2 md:hidden">
              <Button
                variant="ghost"
                size="icon"
                onClick={toggleTheme}
                title={`Switch to ${nextThemeLabel} theme`}
              >
                {theme === "light" ? <MoonStar className="h-4 w-4" /> : <SunMedium className="h-4 w-4" />}
              </Button>

              <DropdownMenu>
                <DropdownMenuTrigger asChild>
                  <Button variant="glass" size="md" className="gap-2 px-3 py-2">
                    <Avatar className="h-6 w-6">
                      <AvatarImage src={farcasterProfilePicture || undefined} alt={truncatedAddress} />
                      <AvatarFallback className="text-xs font-semibold">
                        {avatarFallback}
                      </AvatarFallback>
                    </Avatar>
                    <span className="font-mono text-xs text-[color:var(--text-primary)]">{truncatedAddress}</span>
                  </Button>
                </DropdownMenuTrigger>
                <DropdownMenuContent align="end" className="w-64">
                  <DropdownMenuLabel>Connected Wallet</DropdownMenuLabel>
                  <div className="px-3 pb-2 text-xs text-[color:var(--text-muted)]">
                    <p className="font-mono text-sm text-[color:var(--text-primary)] break-all">
                      {address}
                    </p>
                  </div>
                  <DropdownMenuSeparator />
                  <DropdownMenuItem
                    onSelect={(event) => {
                      event.preventDefault();
                      handleCopyAddress();
                    }}
                    className="gap-2"
                  >
                    {copyState === "copied" ? <Check className="h-4 w-4" /> : <Copy className="h-4 w-4" />}
                    <span>{copyState === "copied" ? "Copied!" : "Copy address"}</span>
                  </DropdownMenuItem>
                  <DropdownMenuItem
                    onSelect={(event) => {
                      event.preventDefault();
                      handleLogout();
                    }}
                    className="gap-2 text-[color:var(--error)] font-semibold"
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
              value={currentView === "game" ? "active" : currentView}
              onValueChange={(value) => setCurrentView(value as View)}
              className="hidden md:flex"
            >
              <TabsList>
                {NAV_ITEMS.map(({ value, label, icon: Icon }) => (
                  <TabsTrigger key={value} value={value} className="gap-2">
                    <Icon className="h-4 w-4" />
                    <span>{label}</span>
                  </TabsTrigger>
                ))}
              </TabsList>
            </Tabs>

            <Button
              variant="ghost"
              size="icon"
              onClick={toggleTheme}
              title={`Switch to ${nextThemeLabel} theme`}
            >
              {theme === "light" ? <MoonStar className="h-4 w-4" /> : <SunMedium className="h-4 w-4" />}
            </Button>

            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <Button variant="glass" className="gap-2 px-3 py-2">
                  <Avatar className="h-8 w-8">
                    <AvatarImage src={farcasterProfilePicture || undefined} alt={truncatedAddress} />
                    <AvatarFallback className="text-xs font-semibold">
                      {avatarFallback}
                    </AvatarFallback>
                  </Avatar>
                  <span className="hidden sm:inline font-mono text-[color:var(--text-primary)]">{truncatedAddress}</span>
                  <span className="sm:hidden font-mono text-[color:var(--text-primary)]">{address?.slice(-4)}</span>
                </Button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end" className="w-64">
                <DropdownMenuLabel>Connected Wallet</DropdownMenuLabel>
                <div className="px-3 pb-2 text-xs text-[color:var(--text-muted)]">
                  <p className="font-mono text-sm text-[color:var(--text-primary)] break-all">
                    {address}
                  </p>
                </div>
                <DropdownMenuSeparator />
                <DropdownMenuItem
                  onSelect={(event) => {
                    event.preventDefault();
                    handleCopyAddress();
                  }}
                  className="gap-2"
                >
                  {copyState === "copied" ? <Check className="h-4 w-4" /> : <Copy className="h-4 w-4" />}
                  <span>{copyState === "copied" ? "Copied!" : "Copy address"}</span>
                </DropdownMenuItem>
                <DropdownMenuItem
                  onSelect={(event) => {
                    event.preventDefault();
                    handleLogout();
                  }}
                  className="gap-2 text-[color:var(--error)] font-semibold"
                >
                  <LogOut className="h-4 w-4" />
                  <span>Log out</span>
                </DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>
          </div>
        </div>
      </header>

      <main className="mx-auto w-full max-w-7xl px-4 py-6 pb-24 md:px-6 md:py-8 md:pb-16">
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

      <nav
        className={cn(
          "md:hidden fixed bottom-0 left-0 right-0 z-40 border-t transition-colors",
          isDarkNavScreen
            ? "bg-[#12091A] border-transparent"
            : "bg-[color:var(--nav-bg)]/95 border-[color:var(--nav-border)] backdrop-blur-xl"
        )}
      >
        <div className="flex items-center justify-around px-3 py-3">
          {NAV_ITEMS.map(({ value, label, icon: Icon }) => {
            const active = currentView === value || (isGameScreen && value === "active");
            return (
              <Button
                key={value}
                variant="ghost"
                size="sm"
                className={cn(
                  "flex h-auto flex-col items-center gap-1 rounded-2xl px-3 py-2 text-xs font-semibold transition-all",
                  isDarkNavScreen ? "text-white/60" : "text-[color:var(--text-muted)]",
                  active &&
                    (isDarkNavScreen
                      ? "bg-[#24133A] text-white shadow-[0_18px_36px_rgba(36,19,58,0.45)]"
                      : "bg-[var(--tab-active-bg)] text-[color:var(--text-primary)] shadow-soft")
                )}
                onClick={() => setCurrentView(value)}
              >
                <Icon
                  className={cn(
                    "h-5 w-5 transition-colors",
                    active
                      ? isDarkNavScreen
                        ? "text-white"
                        : "text-[color:var(--text-primary)]"
                      : isDarkNavScreen
                        ? "text-white/60"
                        : "text-[color:var(--text-muted)]"
                  )}
                />
                <span
                  className={cn(
                    "text-xs",
                    active
                      ? isDarkNavScreen
                        ? "text-white"
                        : "text-[color:var(--text-primary)]"
                      : isDarkNavScreen
                        ? "text-white/60"
                        : "text-[color:var(--text-muted)]"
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
