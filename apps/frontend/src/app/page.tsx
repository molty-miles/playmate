"use client";

import { useEffect, useState } from "react";
import type { ComponentType, SVGProps } from "react";
import type { Game } from "@playmate/shared-types";
import { useAccount, useDisconnect } from "wagmi";
import dynamic from "next/dynamic";

// Neo-Brutalist Components
import { MacMenuBar } from "@/components/ui/neo/MacMenuBar";
import { MacWindow } from "@/components/ui/neo/MacWindow";
import { BrutalistButton } from "@/components/ui/neo/BrutalistButton";

// Lazy load heavy components
const Lobby = dynamic(() => import("@/components/Lobby").then(mod => ({ default: mod.Lobby })), {
  loading: () => <div className="p-8 font-mono text-center">LOADING MODULE...</div>,
  ssr: false
});

const GameRoom = dynamic(() => import("@/components/GameRoom").then(mod => ({ default: mod.GameRoom })), {
  loading: () => <div className="p-8 font-mono text-center">LOADING MODULE...</div>,
  ssr: false
});

const LiveGamePage = dynamic(() => import("@/components/LiveGamePage").then(mod => ({ default: mod.LiveGamePage })), {
  loading: () => <div className="p-8 font-mono text-center">LOADING MODULE...</div>,
  ssr: false
});

const AccountPage = dynamic(() => import("@/components/AccountPage").then(mod => ({ default: mod.AccountPage })), {
  loading: () => <div className="p-8 font-mono text-center">LOADING MODULE...</div>,
  ssr: false
});

const ChessLobby = dynamic(() => import("@/components/ChessLobby").then(mod => ({ default: mod.ChessLobby })), {
  loading: () => <div className="p-8 font-mono text-center">LOADING MODULE...</div>,
  ssr: false
});

const TournamentLobby = dynamic(() => import("@/components/TournamentLobby").then(mod => ({ default: mod.TournamentLobby })), {
  loading: () => <div className="p-8 font-mono text-center">LOADING MODULE...</div>,
  ssr: false
});

const TournamentDetails = dynamic(() => import("@/components/TournamentDetails").then(mod => ({ default: mod.TournamentDetails })), {
  loading: () => <div className="p-8 font-mono text-center">LOADING MODULE...</div>,
  ssr: false
});

import { PracticeSetupCard } from "@/components/PracticeSetupCard";
import { ProductTour } from "@/components/ProductTour";
import { useExistingSocket } from "@/lib/useSocket";
import { disconnectSocket } from "@/lib/socket";
import { usePrivyAuth } from "@/lib/usePrivyAuth";
import { cn } from "@/lib/utils";
import {
  AlertCircle,
  Gamepad2,
  Radio,
  Sparkles,
  Trophy,
  User,
} from "lucide-react";


type View = "play" | "tournaments" | "practice" | "live" | "account" | "game";
type LobbyView = Exclude<View, "game">;

type NavItem = {
  value: LobbyView;
  label: string;
  icon: ComponentType<SVGProps<SVGSVGElement>>;
};

const NAV_ITEMS: NavItem[] = [
  { value: "play", label: "Play", icon: Gamepad2 },
  { value: "tournaments", label: "Tournaments", icon: Trophy },
  { value: "practice", label: "Practice", icon: Sparkles },
  { value: "live", label: "Live", icon: Radio },
  { value: "account", label: "Account", icon: User },
];

// Filter nav items based on connection status - hide Account when not connected
const getVisibleNavItems = (isConnected: boolean) => {
  if (!isConnected) {
    return NAV_ITEMS.filter(item => item.value !== "account");
  }
  return NAV_ITEMS;
};

export default function Home() {
  const { isConnected } = useAccount();
  const { disconnect } = useDisconnect();
  const { socket } = useExistingSocket();
  const { isReady: isPrivyReady, logout: privyLogout } = usePrivyAuth();
  const [currentView, setCurrentView] = useState<View>("play");
  const [currentGameId, setCurrentGameId] = useState<string | null>(null);

  // Track if there's an active competitive game to prevent accidental navigation
  const [hasActiveCompetitiveGame, setHasActiveCompetitiveGame] = useState(false);
  const [showNavigationWarning, setShowNavigationWarning] = useState(false);
  const [pendingNavigation, setPendingNavigation] = useState<View | null>(null);

  // Game type tabs for Play and Practice sections
  const [playGameTab, setPlayGameTab] = useState<"checkers" | "chess">("checkers");
  const [practiceGameTab, setPracticeGameTab] = useState<"checkers" | "chess">("checkers");

  // Tournament state
  const [selectedTournamentId, setSelectedTournamentId] = useState<string | null>(null);
  const [selectedMatchId, setSelectedMatchId] = useState<string | null>(null);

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

  // Browser navigation protection
  useEffect(() => {
    if (!hasActiveCompetitiveGame) return;

    const handleBeforeUnload = (e: BeforeUnloadEvent) => {
      e.preventDefault();
      e.returnValue = "You have an active competitive match. Leaving will forfeit the game!";
      return "You have an active competitive match. Leaving will forfeit the game!";
    };

    window.addEventListener("beforeunload", handleBeforeUnload);

    return () => {
      window.removeEventListener("beforeunload", handleBeforeUnload);
    };
  }, [hasActiveCompetitiveGame]);

  const handleGameCreated = (gameId: string) => {
    setCurrentGameId(gameId);
    setCurrentView("game");
  };

  const handleGameJoined = (gameId: string) => {
    setCurrentGameId(gameId);
    setCurrentView("game");
  };

  const handleBackToLobby = () => {
    if (hasActiveCompetitiveGame) {
      setShowNavigationWarning(true);
      setPendingNavigation("play");
      return;
    }

    setCurrentGameId(null);
    setCurrentView("play");
    setHasActiveCompetitiveGame(false);
  };

  const handleSafeNavigation = (targetView: View) => {
    if (hasActiveCompetitiveGame && currentView === "game" && targetView !== "game") {
      setShowNavigationWarning(true);
      setPendingNavigation(targetView);
      return;
    }

    setCurrentView(targetView);
  };

  const handleConfirmNavigationForfeit = () => {
    if (!socket || !currentGameId) {
      setShowNavigationWarning(false);
      return;
    }

    socket.emit("forfeit_game", { game_id: currentGameId });
    setHasActiveCompetitiveGame(false);
    setShowNavigationWarning(false);

    if (pendingNavigation) {
      setCurrentView(pendingNavigation);
      setPendingNavigation(null);
    }
    setCurrentGameId(null);
  };

  const handleCancelNavigation = () => {
    setShowNavigationWarning(false);
    setPendingNavigation(null);
  };

  // Show minimal loading state while Privy is initializing
  if (!isPrivyReady) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-neo-platinum px-4 font-mono">
        <div className="flex flex-col items-center gap-4">
           <div className="h-16 w-16 border-4 border-neo-black bg-neo-white animate-pulse"></div>
           <p className="font-bold uppercase tracking-wider">Loading System...</p>
        </div>
      </div>
    );
  }

  const visibleNavItems = getVisibleNavItems(isConnected);

  return (
    <div className="min-h-screen w-full bg-neo-platinum font-sans text-neo-black selection:bg-neo-black selection:text-neo-white">
      <MacMenuBar />

      <main className="mx-auto w-full max-w-7xl px-4 pt-16 pb-24 md:px-6 md:pt-20 md:pb-16">
        
        {/* Navigation Tabs (Desktop & Mobile) */}
        {!currentGameId && (
            <div className="mb-8 flex flex-wrap gap-3 overflow-x-auto pb-2 no-scrollbar">
            {visibleNavItems.map(({ value, label, icon: Icon }) => (
                <BrutalistButton
                key={value}
                active={currentView === value}
                onClick={() => handleSafeNavigation(value as View)}
                className="min-w-[120px] flex-1 md:flex-none gap-2 px-4 py-2 text-xs md:text-sm"
                >
                <Icon className="h-4 w-4" />
                <span>{label}</span>
                </BrutalistButton>
            ))}
            </div>
        )}

        {currentView === "play" && (
          <div className="grid gap-8 lg:grid-cols-12">
            {/* Game Selection Window */}
            <div className="lg:col-span-12">
                <MacWindow title="Game Cartridge Select">
                    <div className="flex flex-col md:flex-row gap-4">
                        <BrutalistButton 
                            active={playGameTab === "checkers"}
                            onClick={() => setPlayGameTab("checkers")}
                            className="flex-1 h-32 text-xl md:text-2xl border-4"
                        >
                            ⚫ CHECKERS
                        </BrutalistButton>
                        <BrutalistButton 
                            active={playGameTab === "chess"}
                            onClick={() => setPlayGameTab("chess")}
                            className="flex-1 h-32 text-xl md:text-2xl border-4"
                        >
                            ♟️ CHESS
                        </BrutalistButton>
                    </div>
                </MacWindow>
            </div>

            {/* Lobby Window */}
            <div className="lg:col-span-12">
               <MacWindow title={`Match Configuration: ${playGameTab.toUpperCase()}`}>
                 {playGameTab === "checkers" ? (
                    <Lobby onGameCreated={handleGameCreated} onGameJoined={handleGameJoined} />
                 ) : (
                    <ChessLobby onGameCreated={handleGameCreated} onGameJoined={handleGameJoined} />
                 )}
               </MacWindow>
            </div>
          </div>
        )}

        {currentView === "tournaments" && (
          <MacWindow title="Tournament Explorer">
            {!selectedTournamentId ? (
              <TournamentLobby
                onTournamentSelected={(tournamentId) => setSelectedTournamentId(tournamentId)}
              />
            ) : (
              <TournamentDetails
                tournamentId={selectedTournamentId}
                onBack={() => setSelectedTournamentId(null)}
                onMatchSelected={(matchId) => setSelectedMatchId(matchId)}
              />
            )}
          </MacWindow>
        )}

        {currentView === "practice" && (
          <MacWindow title="Practice Mode">
             <div className="mb-6 flex gap-4">
                <BrutalistButton active={practiceGameTab === "checkers"} onClick={() => setPracticeGameTab("checkers")} className="flex-1">Checkers</BrutalistButton>
                <BrutalistButton active={practiceGameTab === "chess"} onClick={() => setPracticeGameTab("chess")} className="flex-1">Chess</BrutalistButton>
             </div>
            <PracticeSetupCard
              game={practiceGameTab}
              onGameChange={setPracticeGameTab}
              onGameCreated={handleGameCreated}
            />
          </MacWindow>
        )}

        {currentView === "live" && (
          <MacWindow title="Live Broadcast">
            <LiveGamePage
                onGameJoined={handleGameJoined}
                onTournamentSelected={(tournamentId) => {
                setSelectedTournamentId(tournamentId);
                setCurrentView("tournaments");
                }}
            />
          </MacWindow>
        )}

        {currentView === "account" && (
            <MacWindow title="User Profile">
                <AccountPage />
            </MacWindow>
        )}

        {currentView === "game" && currentGameId && (
            <div className="h-[calc(100vh-80px)]">
                <GameRoom
                    key={currentGameId}
                    gameId={currentGameId}
                    onBack={handleBackToLobby}
                    onGameCreated={handleGameCreated}
                    onCompetitiveGameStateChange={setHasActiveCompetitiveGame}
                />
            </div>
        )}
      </main>

      {/* Product Tour */}
      <ProductTour currentView={currentView} />

      {/* Forfeiture Warning Dialog */}
      {showNavigationWarning && (
        <div className="fixed inset-0 z-[60] flex items-center justify-center bg-black/50 p-4 backdrop-blur-sm">
          <MacWindow title="WARNING" className="w-full max-w-md bg-neo-white shadow-2xl">
            <div className="flex items-center gap-4 mb-4 border-2 border-neo-black p-4 bg-yellow-300">
                <AlertCircle className="h-8 w-8 text-neo-black" />
                <h3 className="font-mono font-bold text-lg uppercase">System Alert</h3>
            </div>
            
            <p className="font-mono text-sm mb-6 px-2">
              You are in an active competitive match. Leaving now will result in an immediate FORFEIT. Your stake will be lost.
            </p>

            <div className="flex gap-4">
              <BrutalistButton
                className="flex-1 bg-neo-white"
                onClick={handleCancelNavigation}
              >
                Cancel
              </BrutalistButton>
              <BrutalistButton
                className="flex-1 bg-red-600 text-white border-red-900"
                onClick={handleConfirmNavigationForfeit}
              >
                Forfeit Game
              </BrutalistButton>
            </div>
          </MacWindow>
        </div>
      )}
    </div>
  );
}
