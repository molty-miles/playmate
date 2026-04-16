"use client";

import { useState, useEffect } from "react";
import { motion, AnimatePresence, LayoutGroup } from "framer-motion";
import { useQuery } from "@tanstack/react-query";
import { Trophy, Users, Coins, Loader2, Calendar, Crown, Disc, ArrowLeft, X } from "lucide-react";
import { cn } from "@/lib/utils";
import { BrutalistButton } from "@/components/ui/neo/BrutalistButton";
import { MacWindow } from "@/components/ui/neo/MacWindow";
import { TournamentDetails } from "@/components/TournamentDetails";
import { CreateTournamentWizard } from "@/components/CreateTournamentWizard";
import { ZONE_LABELS } from "@/types/zone";

interface Tournament {
  id: string;
  name: string;
  status: "registration" | "running" | "finalized" | "completed" | "cancelled";
  maxPlayers: number;
  playerCount: number;
  entryFee: string;
  prizePool: string;
  currentRound: number;
  totalRounds: number;
  startTime: string | null;
  createdAt: string;
  gameType: "chess" | "checkers";
}

interface TournamentCardProps {
  tournament: Tournament;
  onSelect: (id: string) => void;
  index: number;
}

function TournamentCard({ tournament, onSelect, index }: TournamentCardProps) {
  const getStatusBadge = (status: Tournament["status"]) => {
    const variants: Record<Tournament["status"], { label: string; className: string }> = {
      registration: { label: "OPEN", className: "bg-[var(--success)] text-white" },
      running: { label: "LIVE", className: "bg-[var(--info)] text-white" },
      finalized: { label: "ENDED", className: "bg-neo-platinum text-neo-black/60" },
      completed: { label: "DONE", className: "bg-neo-platinum text-neo-black/60" },
      cancelled: { label: "VOID", className: "bg-[var(--error)] text-white" },
    };
    const variant = variants[status];
    return (
      <span className={cn("border-2 border-neo-black px-2 py-0.5 font-mono text-xs font-bold uppercase", variant.className)}>
        {variant.label}
      </span>
    );
  };

  const formatRelativeDate = (dateString: string | null) => {
    if (!dateString) return "NOW";
    const date = new Date(dateString);
    const now = new Date();
    const diffMs = date.getTime() - now.getTime();
    const diffMins = Math.floor(diffMs / (1000 * 60));

    if (diffMins < 60) {
      if (diffMins <= 5) return "SOON";
      return `${diffMins}M`;
    }

    return date.toLocaleDateString('en-US', {
      month: 'short',
      day: 'numeric',
      hour: 'numeric',
      hour12: true
    }).toUpperCase();
  };

  const progressPercent = (tournament.playerCount / tournament.maxPlayers) * 100;

  return (
    <motion.div
      layout
      initial={{ opacity: 0, y: 20, scale: 0.95 }}
      animate={{ opacity: 1, y: 0, scale: 1 }}
      exit={{ opacity: 0, scale: 0.95, transition: { duration: 0.2 } }}
      transition={{
        duration: 0.4,
        delay: index * 0.08,
        ease: [0.4, 0, 0.2, 1]
      }}
      whileHover={{
        scale: 1.02,
        boxShadow: "0 8px 30px rgba(0, 0, 0, 0.12)",
        transition: { duration: 0.2 }
      }}
      whileTap={{ scale: 0.98 }}
      className="group relative flex cursor-pointer flex-col gap-3 border-2 border-neo-black bg-neo-white p-4 shadow-[4px_4px_0px_0px_var(--neo-black)] transition-shadow hover:shadow-[6px_6px_0px_0px_var(--neo-black)]"
      onClick={() => onSelect(tournament.id)}
    >
      <div className="flex items-start justify-between">
        <div className="flex items-center gap-2">
          {tournament.gameType === "chess" ? (
            <Crown className="h-5 w-5 text-[var(--brown-primary)]" />
          ) : (
            <Disc className="h-5 w-5 text-[var(--brown-primary)]" />
          )}
          <h3 className="font-bold uppercase tracking-tight line-clamp-1">{tournament.name}</h3>
        </div>
        {getStatusBadge(tournament.status)}
      </div>

      <div className="grid grid-cols-2 gap-2 text-xs border-y-2 border-neo-black py-2 my-1 bg-neo-platinum/30">
        <div className="flex items-center gap-2 px-2">
          <Calendar className="h-3 w-3" />
          <span>{formatRelativeDate(tournament.startTime)}</span>
        </div>
        <div className="flex items-center gap-2 justify-end px-2 border-l-2 border-neo-black">
          <Users className="h-3 w-3" />
          <span>{tournament.playerCount}/{tournament.maxPlayers}</span>
        </div>
        <div className="flex items-center gap-2 px-2 border-t-2 border-neo-black pt-1">
          <Coins className="h-3 w-3" />
          <span>{Number(tournament.entryFee) > 0 ? `$${tournament.entryFee}` : "FREE"}</span>
        </div>
        <div className="flex items-center gap-2 justify-end px-2 border-l-2 border-t-2 border-neo-black pt-1">
          <Trophy className="h-3 w-3" />
          <span>${tournament.prizePool}</span>
        </div>
      </div>

      <div className="space-y-1">
        <div className="flex justify-between text-[10px] font-bold uppercase">
          <span>Capacity</span>
          <span>{progressPercent.toFixed(0)}%</span>
        </div>
        <motion.div
          className="h-2 bg-neo-platinum border border-neo-black overflow-hidden"
          initial={{ width: 0 }}
          animate={{ width: "100%" }}
        >
          <motion.div
            className={cn(
              "h-full",
              tournament.status === "registration" ? "bg-[var(--success)]" :
              tournament.status === "running" ? "bg-[var(--info)]" : "bg-neo-black/30"
            )}
            initial={{ width: 0 }}
            animate={{ width: `${progressPercent}%` }}
            transition={{ duration: 0.6, delay: 0.2 + index * 0.08, ease: "easeOut" }}
          />
        </motion.div>
      </div>

      <div className="flex justify-end">
        <span className="text-[10px] font-bold uppercase underline decoration-2 group-hover:text-[var(--brown-primary)] transition-colors">
          {tournament.status === "registration" ? "REGISTER NOW ->" : "VIEW DETAILS ->"}
        </span>
      </div>
    </motion.div>
  );
}

export function TournamentZone({ zoneId }: { zoneId: string }) {
  const [activeTab, setActiveTab] = useState<"upcoming" | "running" | "finished">("upcoming");
  const [selectedTournamentId, setSelectedTournamentId] = useState<string | null>(null);

  const { data: tournaments = [], isLoading } = useQuery({
    queryKey: ['tournaments', activeTab],
    queryFn: async () => {
      const apiUrl = process.env.NEXT_PUBLIC_API_URL || "http://localhost:3001";
      const statusFilter = activeTab === "upcoming" ? "registration" :
        activeTab === "running" ? "running" : "finalized,completed";

      const response = await fetch(`${apiUrl}/api/tournaments?status=${statusFilter}&limit=20`);
      if (!response.ok) throw new Error("Failed to load tournaments");

      const data = await response.json();
      return (data.data as Tournament[]) || [];
    },
    refetchOnWindowFocus: true,
    staleTime: 10000,
  });

  const handleTournamentSelect = (id: string) => {
    setSelectedTournamentId(id);
  };

  const handleBackToList = () => {
    setSelectedTournamentId(null);
  };

  return (
    <div className="w-full h-full overflow-auto">
      <AnimatePresence mode="wait">
        {selectedTournamentId ? (
          <motion.div
            key="details"
            initial={{ opacity: 0, x: 50 }}
            animate={{ opacity: 1, x: 0 }}
            exit={{ opacity: 0, x: -50 }}
            transition={{ duration: 0.3, ease: "easeInOut" }}
            className="h-full"
          >
            <div className="flex items-center gap-3 mb-4">
              <BrutalistButton onClick={handleBackToList} className="gap-2 h-10 px-4 text-xs">
                <ArrowLeft className="h-4 w-4" />
                BACK TO LIST
              </BrutalistButton>
              <button
                onClick={handleBackToList}
                className="md:hidden p-2 border-2 border-neo-black bg-neo-white"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <div className="bg-neo-white/80 backdrop-blur-sm border-2 border-neo-black p-4">
              <TournamentDetails
                tournamentId={selectedTournamentId}
                onBack={handleBackToList}
                onMatchSelected={() => {}}
              />
            </div>
          </motion.div>
        ) : (
          <motion.div
            key="list"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="space-y-4 p-4 md:p-6"
          >
            <div className="flex items-center justify-between border-b-2 border-neo-black pb-4">
              <div>
                <h2 className="text-lg font-bold uppercase tracking-wider flex items-center gap-2">
                  <Trophy className="w-5 h-5 text-[var(--brown-primary)]" />
                  {ZONE_LABELS.tournaments}
                </h2>
                <p className="text-xs text-neo-black/60">Swiss System • 5m Timer</p>
              </div>
              <CreateTournamentWizard />
            </div>

            <div className="flex gap-2">
              {(["upcoming", "running", "finished"] as const).map((tab) => (
                <motion.div
                  key={tab}
                  whileHover={{ scale: 1.02 }}
                  whileTap={{ scale: 0.98 }}
                  className="flex-1"
                >
                  <BrutalistButton
                    active={activeTab === tab}
                    onClick={() => setActiveTab(tab)}
                    className="w-full h-10 px-0 text-xs"
                  >
                    {tab === "upcoming" ? "UPCOMING" : tab === "running" ? "LIVE" : "ARCHIVE"}
                  </BrutalistButton>
                </motion.div>
              ))}
            </div>

            <LayoutGroup>
              {isLoading ? (
                <motion.div
                  initial={{ opacity: 0 }}
                  animate={{ opacity: 1 }}
                  className="flex flex-col items-center justify-center py-12 border-2 border-dashed border-neo-black bg-neo-white"
                >
                  <Loader2 className="h-8 w-8 animate-spin text-neo-black" />
                  <p className="mt-2 text-xs font-bold">LOADING DATA...</p>
                </motion.div>
              ) : tournaments.length === 0 ? (
                <motion.div
                  initial={{ opacity: 0 }}
                  animate={{ opacity: 1 }}
                  className="flex flex-col items-center justify-center py-12 border-2 border-dashed border-neo-black bg-neo-white"
                >
                  <Trophy className="h-10 w-10 text-neo-black/40 mb-2" />
                  <p className="text-xs font-bold text-neo-black/50">NO TOURNAMENTS FOUND</p>
                </motion.div>
              ) : (
                <motion.div
                  layout
                  className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4"
                >
                  <AnimatePresence mode="popLayout">
                    {tournaments.map((tournament, index) => (
                      <TournamentCard
                        key={tournament.id}
                        tournament={tournament}
                        onSelect={handleTournamentSelect}
                        index={index}
                      />
                    ))}
                  </AnimatePresence>
                </motion.div>
              )}
            </LayoutGroup>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
