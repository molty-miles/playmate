"use client";

import { useCallback, useEffect, useState, memo, useMemo } from "react";
import { toast } from "sonner";
import { BrutalistButton } from "@/components/ui/neo/BrutalistButton";
import { BrutalistInput } from "@/components/ui/neo/BrutalistInput";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Trophy, Users, Clock, Coins, Loader2, ArrowLeft, Calendar, Target, Crown, Disc } from "lucide-react";
import { cn } from "@/lib/utils";
import { useAccount } from "wagmi";
import { usePrivyAuth } from "@/lib/usePrivyAuth";
import { StandingsTable } from "./StandingsTable";
import { PairingsView } from "./PairingsView";
import { TournamentChessBoard } from "./TournamentChessBoard";
import { HostDashboard } from "./HostDashboard";
import { useTournamentRegistration } from "@/lib/contracts/useTournamentRegistration";
import { useQuery } from "@tanstack/react-query";
import {
    Dialog,
    DialogContent,
    DialogDescription,
    DialogFooter,
    DialogHeader,
    DialogTitle,
    DialogTrigger,
} from "@/components/ui/dialog";
import { Label } from "@/components/ui/label";

import { AlertCircle } from "lucide-react";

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
    tournamentType: number;
    registrationMode?: number; // 0=Free, 1=Paid
    registration_mode?: number; // snake_case from backend
    startTime: string | null;
    createdAt: string;
    host: string;
    contract_address?: string;
    contractAddress?: string;
    entry_fee?: string; // snake_case from backend
    is_private?: boolean; // Whether tournament requires passcode
    passcode_hash?: string; // Passcode hash from contract (non-zero = private)
    gameType?: "chess" | "checkers";
    game_type?: "chess" | "checkers"; // snake_case from backend
}

interface TournamentDetailsProps {
    tournamentId: string;
    onBack: () => void;
    onMatchSelected: (matchId: string) => void;
}

export const TournamentDetails = memo(function TournamentDetails({ tournamentId, onBack, onMatchSelected }: TournamentDetailsProps) {
    const { address } = useAccount();
    const { ensureWalletConnected } = usePrivyAuth();
    const [activeTab, setActiveTab] = useState<"info" | "standings" | "matches">("info");
    const [selectedMatchId, setSelectedMatchId] = useState<string | null>(null);

    // Fetch tournament details using React Query
    const { data: tournament, isLoading: loading, error: queryError, refetch: loadTournamentDetails } = useQuery({
        queryKey: ['tournament', tournamentId],
        queryFn: async () => {
            const apiUrl = process.env.NEXT_PUBLIC_API_URL || "http://localhost:3001";
            const response = await fetch(`${apiUrl}/api/tournaments/${tournamentId}`);

            if (!response.ok) {
                throw new Error("Failed to load tournament details");
            }

            const data = await response.json();
            return data.data as Tournament;
        },
        enabled: !!tournamentId,
        staleTime: 10000, // 10 seconds
    });

    // Registration hook
    const {
        registerForTournament,
        isRegistering,
        isApproving,
        isSubmittingRegistration,
        isConfirmingRegistration,
        isComplete,
        error: registrationError,
        step,
        reset: resetRegistration
    } = useTournamentRegistration();

    const [isDialogOpen, setIsDialogOpen] = useState(false);
    const [passcodeInput, setPasscodeInput] = useState("");
    const [viewError, setViewError] = useState<string | null>(null);

    // Reload when registration completes
    useEffect(() => {
        if (isComplete) {
            toast.success("Successfully registered for the tournament!");
            // Data refresh is handled automatically by useQuery due to invalidation in useTournamentRegistration
            setIsDialogOpen(false);
            setViewError(null);
            resetRegistration();
        }
    }, [isComplete, resetRegistration]);

    const handleRegisterClick = () => {
        if (!address) {
            ensureWalletConnected();
            return;
        }
        setViewError(null);
        setIsDialogOpen(true);
    };

    const confirmRegistration = async () => {
        if (!tournament) return;
        setViewError(null);

        // Use contract address from backend (support both snake_case and camelCase)
        const contractAddr = (tournament as any).contract_address || (tournament as any).contractAddress;

        if (!contractAddr) {
            setViewError("Tournament contract address validation failed");
            return;
        }

        const regMode = tournament.registrationMode ?? (tournament as any).registration_mode ?? 0;
        // Handle both camelCase and snake_case field names for entry fee
        const feeValue = tournament.entryFee || (tournament as any).entry_fee || "0";
        const entryFeeValue = parseFloat(feeValue);

        // Validate: if registration mode is Paid (1), entry fee must be > 0
        if (regMode === 1 && entryFeeValue <= 0) {
            setViewError("Invalid tournament configuration: Paid tournament must have entry fee > 0");
            return;
        }

        await registerForTournament({
            tournamentAddress: contractAddr as `0x${string}`,
            entryFeeUSDC: isNaN(entryFeeValue) ? 0 : entryFeeValue,
            passcode: passcodeInput || undefined
        });
    };

    // Memoize status badge variants to prevent recreation on each render
    const statusVariants = useMemo(() => ({
        registration: { label: "OPEN", className: "bg-[var(--success)] text-white" },
        running: { label: "LIVE", className: "bg-[var(--info)] text-white" },
        finalized: { label: "ENDED", className: "bg-neo-platinum text-neo-black/60" },
        completed: { label: "DONE", className: "bg-neo-platinum text-neo-black/60" },
        cancelled: { label: "VOID", className: "bg-[var(--error)] text-white" },
    }), []);

    const getStatusBadge = useCallback((status: Tournament["status"]) => {
        const variant = statusVariants[status];
        return (
            <span className={cn("border-2 border-neo-black px-2 py-0.5 font-mono text-xs font-bold uppercase", variant.className)}>
                {variant.label}
            </span>
        );
    }, [statusVariants]);

    if (loading) {
        return (
            <div className="flex items-center justify-center py-12 border-2 border-neo-black bg-neo-white">
                <Loader2 className="h-8 w-8 animate-spin text-neo-black" />
            </div>
        );
    }

    if (queryError || !tournament) {
        const errorMessage = queryError instanceof Error ? queryError.message : "Tournament not found";
        return (
            <div className="space-y-4 font-mono">
                <BrutalistButton onClick={onBack} className="gap-2">
                    <ArrowLeft className="h-4 w-4" />
                    BACK
                </BrutalistButton>
                <div className="border-2 border-neo-black bg-[var(--error)]/10 p-4 text-sm font-bold text-neo-black">
                    <div className="flex items-center gap-2">
                        <AlertCircle className="h-4 w-4" />
                        <span>{errorMessage}</span>
                    </div>
                </div>
            </div>
        );
    }

    if (selectedMatchId) {
        return (
            <div className="space-y-4">
                <TournamentChessBoard
                    matchId={selectedMatchId}
                    onBack={() => setSelectedMatchId(null)}
                />
            </div>
        );
    }

    return (
        <div className="space-y-4 font-mono">
            {/* Back Button */}
            <BrutalistButton onClick={onBack} className="gap-2 h-10 px-4 text-xs">
                <ArrowLeft className="h-4 w-4" />
                BACK TO LIST
            </BrutalistButton>

            {/* Host Dashboard */}
            <HostDashboard tournament={tournament} onRefresh={loadTournamentDetails} />

            {/* Tournament Header */}
            <div className="border-2 border-neo-black bg-neo-white p-4">
                <div className="flex items-start justify-between border-b-2 border-neo-black pb-4 mb-4">
                    <div className="flex-1">
                        <div className="flex items-center gap-3 mb-1">
                            <Trophy className="h-6 w-6 text-neo-black" />
                            <h1 className="text-xl font-bold uppercase">{tournament.name}</h1>
                            {getStatusBadge(tournament.status)}
                        </div>
                        <p className="text-xs text-neo-black/60 uppercase tracking-wide">
                            {tournament.status === "running" && (
                                <span>Round {tournament.currentRound} of {tournament.totalRounds}</span>
                            )}
                            {tournament.status === "registration" && (
                                <span>Registration open • {tournament.playerCount}/{tournament.maxPlayers} players</span>
                            )}
                        </p>
                    </div>
                    <BrutalistButton
                        className="gap-2 hidden md:flex h-10 text-xs"
                        onClick={() => window.open(`/tournaments/${tournamentId}/broadcast`, '_blank')}
                    >
                        <Trophy className="h-4 w-4" />
                        STREAM
                    </BrutalistButton>
                </div>
                
                <div className="grid grid-cols-2 md:grid-cols-5 gap-4 text-sm">
                    <div className="flex flex-col gap-1">
                        <span className="text-xs font-bold uppercase text-neo-black/50">Game</span>
                        <div className="flex items-center gap-1.5 font-bold uppercase">
                            {(tournament.gameType || tournament.game_type) === "chess" ? (
                                <>
                                    <Crown className="h-4 w-4" />
                                    <span>Chess</span>
                                </>
                            ) : (
                                <>
                                    <Disc className="h-4 w-4" />
                                    <span>Checkers</span>
                                </>
                            )}
                        </div>
                    </div>
                    <div className="flex flex-col gap-1">
                        <span className="text-xs font-bold uppercase text-neo-black/50">Entry Fee</span>
                        <div className="flex items-center gap-1.5 font-bold">
                            <Coins className="h-4 w-4" />
                            <span>{Number(tournament.entryFee) > 0 ? `${tournament.entryFee}` : "FREE"}</span>
                        </div>
                    </div>
                    <div className="flex flex-col gap-1">
                        <span className="text-xs font-bold uppercase text-neo-black/50">Prize Pool</span>
                        <div className="flex items-center gap-1.5 font-bold">
                            <Trophy className="h-4 w-4" />
                            <span>${tournament.prizePool}</span>
                        </div>
                    </div>
                    <div className="flex flex-col gap-1">
                        <span className="text-xs font-bold uppercase text-neo-black/50">Players</span>
                        <div className="flex items-center gap-1.5 font-bold">
                            <Users className="h-4 w-4" />
                            <span>{tournament.playerCount}/{tournament.maxPlayers}</span>
                        </div>
                    </div>
                    <div className="flex flex-col gap-1">
                        <span className="text-xs font-bold uppercase text-neo-black/50">Format</span>
                        <div className="flex items-center gap-1.5 font-bold uppercase">
                            <Target className="h-4 w-4" />
                            <span>{tournament.tournamentType === 1 ? "Elimination" : "Swiss"}</span>
                        </div>
                    </div>
                </div>

                {tournament.status === "registration" && (
                    <Dialog open={isDialogOpen} onOpenChange={setIsDialogOpen}>
                        <DialogTrigger asChild>
                            <BrutalistButton
                                className="w-full mt-6 h-14 text-lg bg-neo-black text-neo-white hover:bg-neo-black/80"
                                disabled={isRegistering || isApproving}
                                onClick={handleRegisterClick}
                            >
                                REGISTER NOW
                            </BrutalistButton>
                        </DialogTrigger>
                        <DialogContent className="border-2 border-neo-black bg-neo-white shadow-neo p-0 sm:max-w-[425px]">
                            <DialogHeader className="border-b-2 border-neo-black p-4 bg-neo-platinum">
                                <DialogTitle className="text-xl font-bold uppercase">Tournament Registration</DialogTitle>
                                <DialogDescription className="text-xs font-mono text-neo-black mt-1">
                                    Join {tournament.name}
                                </DialogDescription>
                            </DialogHeader>

                            { (registrationError || viewError) && (
                                <div className="mx-4 mt-4 p-3 text-sm border-2 border-neo-black bg-[var(--error)]/10 text-neo-black font-bold">
                                    <div className="flex items-center gap-2 mb-1">
                                        <AlertCircle className="h-4 w-4" />
                                        <span>ERROR</span>
                                    </div>
                                    <div>{registrationError || viewError}</div>
                                </div>
                            )}

                            <div className="grid gap-4 p-4">
                                <div className="flex flex-col gap-2 border-2 border-neo-black p-3 bg-neo-platinum/20">
                                    <Label className="text-xs font-bold uppercase">Entry Fee</Label>
                                    <div className="text-2xl font-bold flex items-center gap-2">
                                        <Coins className="h-6 w-6" />
                                        {Number(tournament.entryFee) > 0 ? (
                                            <div className="flex flex-col">
                                                <span>${tournament.entryFee} USDC</span>
                                                <span className="text-xs font-normal text-neo-black/50 uppercase">Approval required</span>
                                            </div>
                                        ) : (
                                            <span>FREE</span>
                                        )}
                                    </div>
                                </div>

                                {/* Only show passcode field for private tournaments */}
                                {((tournament as any).is_private ||
                                    ((tournament as any).passcode_hash &&
                                        (tournament as any).passcode_hash !== "0x0000000000000000000000000000000000000000000000000000000000000000")) && (
                                        <div className="flex flex-col gap-2">
                                            <Label htmlFor="passcode" className="text-xs font-bold uppercase">
                                                Passcode <span className="text-[var(--error)]">*</span>
                                            </Label>
                                            <BrutalistInput
                                                id="passcode"
                                                placeholder="ENTER PASSCODE"
                                                value={passcodeInput}
                                                onChange={(e) => setPasscodeInput(e.target.value)}
                                            />
                                        </div>
                                    )}
                            </div>

                            <DialogFooter className="p-4 border-t-2 border-neo-black bg-neo-platinum/50">
                                <BrutalistButton
                                    onClick={confirmRegistration}
                                    disabled={isRegistering || isApproving || isSubmittingRegistration || isConfirmingRegistration}
                                    className="w-full bg-neo-black text-neo-white hover:bg-neo-black/80"
                                >
                                    {isApproving ? (
                                        <>
                                            <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                                            APPROVING USDC...
                                        </>
                                    ) : isSubmittingRegistration ? (
                                        <>
                                            <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                                            SUBMITTING...
                                        </>
                                    ) : isConfirmingRegistration ? (
                                        <>
                                            <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                                            CONFIRMING...
                                        </>
                                    ) : (
                                        "CONFIRM ENTRY"
                                    )}
                                </BrutalistButton>
                            </DialogFooter>
                        </DialogContent>
                    </Dialog>
                )}
            </div>

            {/* Tabs */}
            <Tabs value={activeTab} onValueChange={(v) => setActiveTab(v as typeof activeTab)} className="w-full">
                <TabsList className="grid w-full grid-cols-3 bg-neo-white border-2 border-neo-black p-0 h-12">
                    <TabsTrigger value="info" className="text-xs font-bold uppercase h-full data-[state=active]:bg-neo-black data-[state=active]:text-neo-white rounded-none border-r-2 border-neo-black last:border-r-0">Info</TabsTrigger>
                    <TabsTrigger value="standings" className="text-xs font-bold uppercase h-full data-[state=active]:bg-neo-black data-[state=active]:text-neo-white rounded-none border-r-2 border-neo-black last:border-r-0">Standings</TabsTrigger>
                    <TabsTrigger value="matches" className="text-xs font-bold uppercase h-full data-[state=active]:bg-neo-black data-[state=active]:text-neo-white rounded-none last:border-r-0">Matches</TabsTrigger>
                </TabsList>

                <TabsContent value="info" className="mt-4">
                    <div className="border-2 border-neo-black bg-neo-white p-4">
                        <h3 className="font-bold uppercase text-sm mb-2 border-b-2 border-neo-black pb-2">Tournament Rules</h3>
                        <div className="text-xs font-mono space-y-2">
                            <p>• {tournament.tournamentType === 1 ? "Single Elimination bracket" : `Swiss system format with ${tournament.totalRounds} rounds`}</p>
                            <p>• 5-minute time limit per move</p>
                            <p>• {tournament.tournamentType === 1 ? "Winner advances" : "Buchholz tiebreak system"}</p>
                            <p>• Prize distribution: 1st (55%), 2nd (20%), 3rd (10%)</p>
                        </div>
                    </div>
                </TabsContent>

                <TabsContent value="standings" className="mt-4">
                    <StandingsTable tournamentId={tournamentId} />
                </TabsContent>

                <TabsContent value="matches" className="mt-4">
                    <PairingsView tournamentId={tournamentId} onMatchSelected={setSelectedMatchId} />
                </TabsContent>
            </Tabs>
        </div>
    );
});