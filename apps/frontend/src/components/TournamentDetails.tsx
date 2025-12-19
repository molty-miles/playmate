"use client";

import { useCallback, useEffect, useState, memo, useMemo } from "react";
import { toast } from "sonner";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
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
import {
    Dialog,
    DialogContent,
    DialogDescription,
    DialogFooter,
    DialogHeader,
    DialogTitle,
    DialogTrigger,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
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
    const [tournament, setTournament] = useState<Tournament | null>(null);
    const [loading, setLoading] = useState(true);
    const [viewError, setViewError] = useState("");
    const [activeTab, setActiveTab] = useState<"info" | "standings" | "matches">("info");
    const [selectedMatchId, setSelectedMatchId] = useState<string | null>(null);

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

    const loadTournamentDetails = useCallback(async () => {
        try {
            setLoading(true);
            setViewError("");

            const apiUrl = process.env.NEXT_PUBLIC_API_URL || "http://localhost:3001";
            const response = await fetch(`${apiUrl}/api/tournaments/${tournamentId}`);

            if (!response.ok) {
                throw new Error("Failed to load tournament details");
            }

            const data = await response.json();
            setTournament(data.data);
        } catch (err) {
            setViewError(err instanceof Error ? err.message : "Failed to load tournament");
        } finally {
            setLoading(false);
        }
    }, [tournamentId]);

    useEffect(() => {
        loadTournamentDetails();
    }, [loadTournamentDetails]);

    // Reload when registration completes
    useEffect(() => {
        if (isComplete) {
            toast.success("Successfully registered for the tournament!");
            // Optimistic update for immediate feedback
            setTournament(prev => prev ? ({
                ...prev,
                playerCount: prev.playerCount + 1
            }) : null);

            loadTournamentDetails();
            setIsDialogOpen(false);
            resetRegistration();
        }
    }, [isComplete, loadTournamentDetails, resetRegistration]);

    const handleRegisterClick = () => {
        if (!address) {
            ensureWalletConnected();
            return;
        }
        setIsDialogOpen(true);
    };

    const confirmRegistration = async () => {
        if (!tournament) return;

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
        registration: { label: "Open", className: "bg-green-500/20 text-green-400 border-green-500/30" },
        running: { label: "Live", className: "bg-blue-500/20 text-blue-400 border-blue-500/30" },
        finalized: { label: "Ended", className: "bg-gray-500/20 text-gray-400 border-gray-500/30" },
        completed: { label: "Completed", className: "bg-purple-500/20 text-purple-400 border-purple-500/30" },
        cancelled: { label: "Cancelled", className: "bg-red-500/20 text-red-400 border-red-500/30" },
    }), []);

    const getStatusBadge = useCallback((status: Tournament["status"]) => {
        const variant = statusVariants[status];
        return (
            <Badge variant="outline" className={cn("text-xs font-semibold", variant.className)}>
                {variant.label}
            </Badge>
        );
    }, [statusVariants]);

    if (loading) {
        return (
            <Card className="glass">
                <CardContent className="flex items-center justify-center py-12">
                    <Loader2 className="h-8 w-8 animate-spin text-[color:var(--text-muted)]" />
                </CardContent>
            </Card>
        );
    }

    if (viewError || !tournament) {
        return (
            <div className="space-y-4">
                <Button variant="ghost" size="sm" onClick={onBack} className="gap-2">
                    <ArrowLeft className="h-4 w-4" />
                    Back
                </Button>
                <Card className="border border-[color:var(--error)]/60 bg-[color:var(--error)]/5">
                    <CardContent className="flex items-center gap-3 py-3 text-sm font-medium text-[color:var(--error)]">
                        <span className="flex h-2 w-2 rounded-full bg-[color:var(--error)] animate-pulse" />
                        {viewError || "Tournament not found"}
                    </CardContent>
                </Card>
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
        <div className="space-y-4">
            {/* Back Button */}
            <Button variant="ghost" size="sm" onClick={onBack} className="gap-2">
                <ArrowLeft className="h-4 w-4" />
                Back to Tournaments
            </Button>

            {/* Host Dashboard */}
            <HostDashboard tournament={tournament} onRefresh={loadTournamentDetails} />

            {/* Tournament Header */}
            <Card className="glass border-[color:var(--border)]">
                <CardHeader className="pb-3 pt-4">
                    <div className="flex items-start justify-between">
                        <div className="flex-1">
                            <div className="flex items-center gap-2 mb-1">
                                <Trophy className="h-5 w-5 text-yellow-500" />
                                <CardTitle className="text-lg">{tournament.name}</CardTitle>
                                {getStatusBadge(tournament.status)}
                            </div>
                            <CardDescription className="text-xs">
                                {tournament.status === "running" && (
                                    <span>Round {tournament.currentRound} of {tournament.totalRounds}</span>
                                )}
                                {tournament.status === "registration" && (
                                    <span>Registration open • {tournament.playerCount}/{tournament.maxPlayers} players</span>
                                )}
                            </CardDescription>
                        </div>
                        <Button
                            variant="outline"
                            size="sm"
                            className="gap-2 ml-auto hidden md:flex"
                            onClick={() => window.open(`/tournaments/${tournamentId}/broadcast`, '_blank')}
                        >
                            <Trophy className="h-4 w-4" />
                            Watch Stream
                        </Button>
                    </div>
                </CardHeader>
                <CardContent className="pt-0 pb-4">
                    <div className="grid grid-cols-2 md:grid-cols-5 gap-3 text-sm">
                        <div className="flex flex-col gap-1">
                            <span className="text-[color:var(--text-muted)] text-xs">Game</span>
                            <div className="flex items-center gap-1.5 font-semibold">
                                {(tournament.gameType || tournament.game_type) === "chess" ? (
                                    <>
                                        <Crown className="h-4 w-4 text-blue-500" />
                                        <span>Chess</span>
                                    </>
                                ) : (
                                    <>
                                        <Disc className="h-4 w-4 text-red-500" />
                                        <span>Checkers</span>
                                    </>
                                )}
                            </div>
                        </div>
                        <div className="flex flex-col gap-1">
                            <span className="text-[color:var(--text-muted)] text-xs">Entry Fee</span>
                            <div className="flex items-center gap-1.5 font-semibold">
                                <Coins className="h-4 w-4 text-yellow-500" />
                                <span>{Number(tournament.entryFee) > 0 ? `${tournament.entryFee}` : "Free"}</span>
                            </div>
                        </div>
                        <div className="flex flex-col gap-1">
                            <span className="text-[color:var(--text-muted)] text-xs">Prize Pool</span>
                            <div className="flex items-center gap-1.5 font-semibold">
                                <Trophy className="h-4 w-4 text-yellow-500" />
                                <span>${tournament.prizePool}</span>
                            </div>
                        </div>
                        <div className="flex flex-col gap-1">
                            <span className="text-[color:var(--text-muted)] text-xs">Players</span>
                            <div className="flex items-center gap-1.5 font-semibold">
                                <Users className="h-4 w-4" />
                                <span>{tournament.playerCount}/{tournament.maxPlayers}</span>
                            </div>
                        </div>
                        <div className="flex flex-col gap-1">
                            <span className="text-[color:var(--text-muted)] text-xs">Format</span>
                            <div className="flex items-center gap-1.5 font-semibold">
                                <Target className="h-4 w-4" />
                                <span>{tournament.tournamentType === 1 ? "Single Elim" : "Swiss"}</span>
                            </div>
                        </div>
                    </div>

                    {tournament.status === "registration" && (
                        <Dialog open={isDialogOpen} onOpenChange={setIsDialogOpen}>
                            <DialogTrigger asChild>
                                <Button
                                    size="lg"
                                    className="w-full mt-4 font-bold text-base bg-gradient-to-r from-green-600 to-green-700 hover:from-green-700 hover:to-green-800 text-white shadow-lg hover:shadow-xl border border-green-500/50 transition-all duration-200"
                                    disabled={isRegistering || isApproving}
                                    onClick={handleRegisterClick}
                                >
                                    Register for Tournament
                                </Button>
                            </DialogTrigger>
                            <DialogContent className="bg-[color:var(--card-bg)] border-2 border-[color:var(--border)] shadow-2xl text-[color:var(--text-primary)] sm:max-w-[425px]">
                                <DialogHeader className="border-b border-[color:var(--border)] pb-4">
                                    <DialogTitle className="text-2xl font-bold">Tournament Registration</DialogTitle>
                                    <DialogDescription className="text-base text-[color:var(--text-muted)] mt-1">
                                        Join {tournament.name}
                                    </DialogDescription>
                                </DialogHeader>

                                {registrationError && (
                                    <div className="flex flex-col gap-1 p-3 text-sm border rounded-lg bg-red-500/20 border-red-500/50 text-white">
                                        <div className="flex items-center gap-2 font-semibold">
                                            <AlertCircle className="h-4 w-4" />
                                            <span>Registration Error</span>
                                        </div>
                                        <div>{registrationError}</div>
                                    </div>
                                )}

                                <div className="grid gap-4 py-4">
                                    <div className="flex flex-col gap-2">
                                        <Label className="text-sm font-medium">Entry Fee</Label>
                                        <div className="text-2xl font-bold flex items-center gap-2">
                                            <Coins className="h-6 w-6 text-yellow-500" />
                                            {Number(tournament.entryFee) > 0 ? (
                                                <div className="flex flex-col">
                                                    <span>${tournament.entryFee} USDC</span>
                                                    <span className="text-xs font-normal text-[color:var(--text-muted)]">USDC approval required</span>
                                                </div>
                                            ) : (
                                                <span>Free</span>
                                            )}
                                        </div>
                                    </div>

                                    {/* Only show passcode field for private tournaments */}
                                    {((tournament as any).is_private ||
                                        ((tournament as any).passcode_hash &&
                                            (tournament as any).passcode_hash !== "0x0000000000000000000000000000000000000000000000000000000000000000")) && (
                                            <div className="flex flex-col gap-2">
                                                <Label htmlFor="passcode" className="text-sm font-medium">
                                                    Passcode <span className="text-red-400">(Required)</span>
                                                </Label>
                                                <Input
                                                    id="passcode"
                                                    placeholder="Enter passcode for private tournament"
                                                    value={passcodeInput}
                                                    onChange={(e) => setPasscodeInput(e.target.value)}
                                                    className="bg-black/20 border-[color:var(--border)]"
                                                />
                                            </div>
                                        )}
                                </div>

                                <DialogFooter>
                                    <Button
                                        onClick={confirmRegistration}
                                        disabled={isRegistering || isApproving || isSubmittingRegistration || isConfirmingRegistration}
                                        className="w-full bg-gradient-to-r from-blue-600 to-blue-700 hover:from-blue-700 hover:to-blue-800 text-white shadow-lg hover:shadow-xl border border-blue-500/50 transition-all duration-200 font-bold text-base py-5"
                                    >
                                        {isApproving ? (
                                            <>
                                                <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                                                Approving USDC...
                                            </>
                                        ) : isSubmittingRegistration ? (
                                            <>
                                                <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                                                Submitting...
                                            </>
                                        ) : isConfirmingRegistration ? (
                                            <>
                                                <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                                                Waiting for confirmation...
                                            </>
                                        ) : (
                                            "Confirm Registration"
                                        )}
                                    </Button>
                                </DialogFooter>
                            </DialogContent>
                        </Dialog>
                    )}
                </CardContent>
            </Card>

            {/* Tabs */}
            <Tabs value={activeTab} onValueChange={(v) => setActiveTab(v as typeof activeTab)} className="w-full">
                <TabsList className="grid w-full grid-cols-3 glass">
                    <TabsTrigger value="info" className="text-xs">Info</TabsTrigger>
                    <TabsTrigger value="standings" className="text-xs">Standings</TabsTrigger>
                    <TabsTrigger value="matches" className="text-xs">Matches</TabsTrigger>
                </TabsList>

                <TabsContent value="info" className="mt-4">
                    <Card className="glass">
                        <CardHeader className="pb-3 pt-4">
                            <CardTitle className="text-sm">Tournament Rules</CardTitle>
                        </CardHeader>
                        <CardContent className="text-xs text-[color:var(--text-muted)] space-y-2">
                            <p>• {tournament.tournamentType === 1 ? "Single Elimination bracket" : `Swiss system format with ${tournament.totalRounds} rounds`}</p>
                            <p>• 5-minute time limit per move</p>
                            <p>• {tournament.tournamentType === 1 ? "Winner advances" : "Buchholz tiebreak system"}</p>
                            <p>• Prize distribution: 1st (55%), 2nd (20%), 3rd (10%)</p>
                        </CardContent>
                    </Card>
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
