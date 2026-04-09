"use client";

import { useState } from "react";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Loader2, Play, Shuffle, AlertTriangle, CheckCircle2 } from "lucide-react";
import { useWriteContract, useWaitForTransactionReceipt, useAccount, useSignTypedData, usePublicClient } from "wagmi";
import { cn } from "@/lib/utils";
import { TournamentMerkleTree, MatchLeaf } from "@/lib/merkle";

interface HostDashboardProps {
    tournament: any;
    onRefresh: () => void;
}

// Minimal ABI for Tournament interactions
const TOURNAMENT_ABI = [
    {
        inputs: [{ name: "_bracketRoot", type: "bytes32" }],
        name: "startTournament",
        outputs: [],
        stateMutability: "nonpayable",
        type: "function"
    },
    {
        inputs: [],
        name: "startTournament",
        outputs: [],
        stateMutability: "nonpayable",
        type: "function"
    },
    {
        inputs: [
            { name: "round", type: "uint256" },
            { name: "pairingsFlat", type: "address[]" },
            { name: "nonce", type: "uint256" },
            { name: "deadline", type: "uint256" },
            { name: "signature", type: "bytes" }
        ],
        name: "submitPairings",
        outputs: [],
        stateMutability: "nonpayable",
        type: "function"
    }
] as const;

export function HostDashboard({ tournament, onRefresh }: HostDashboardProps) {
    const { address } = useAccount();
    const publicClient = usePublicClient();
    const [generatingPairings, setGeneratingPairings] = useState(false);

    const { writeContract, data: hash, isPending } = useWriteContract();
    const { isLoading: isConfirming, isSuccess } = useWaitForTransactionReceipt({
        hash,
    });

    // Only show if user is host
    if (!address || !tournament || tournament.creator_wallet_address?.toLowerCase() !== address.toLowerCase()) {
        return null;
    }

    const handleStartTournament = async () => {
        try {
            setGeneratingPairings(true);

            // 1. Fetch Pairings from Backend (to generate root)
            const response = await fetch(`/api/tournaments/${tournament.id}/pairings/generate`, {
                method: "POST",
            });

            if (!response.ok) {
                throw new Error("Failed to generate pairings");
            }

            const data = await response.json();

            if (tournament.tournament_type === 1) { // Single Elimination
                const { pairings } = data.data; // Backend returns { round: 1, pairings: [...] }

                // 2. Generate Merkle Root
                const leaves: MatchLeaf[] = pairings.map((p: any) => ({
                    matchIndex: p.matchIndex,
                    playerA: p.playerA,
                    playerB: p.playerB
                }));

                const tree = new TournamentMerkleTree(leaves);
                const root = tree.getRoot();
                console.log("Generated Merkle Root:", root);

                // 3. Submit to Contract with Root
                writeContract({
                    address: tournament.contract_address as `0x${string}`,
                    abi: TOURNAMENT_ABI,
                    functionName: "startTournament",
                    args: [root as `0x${string}`],
                });
            } else {
                // Swiss or others (Legacy/No Root)
                writeContract({
                    address: tournament.contract_address as `0x${string}`,
                    abi: TOURNAMENT_ABI,
                    functionName: "startTournament",
                    args: [],
                });
            }

        } catch (error) {
            console.error("Error starting tournament:", error);
            alert("Failed to start tournament");
        } finally {
            setGeneratingPairings(false);
        }
    };

    const handleSubmitPairings = async () => {
        try {
            setGeneratingPairings(true);

            // 1. Fetch Pairings from Backend
            const response = await fetch(`/api/tournaments/${tournament.id}/pairings/generate`, {
                method: "POST",
            });

            if (!response.ok) {
                throw new Error("Failed to generate pairings");
            }

            const data = await response.json();
            const { round, pairingsFlat, nonce, deadline, signature } = data.data;

            // 2. Submit to Contract
            writeContract({
                address: tournament.contract_address as `0x${string}`,
                abi: TOURNAMENT_ABI,
                functionName: "submitPairings",
                args: [BigInt(round), pairingsFlat, BigInt(nonce), BigInt(deadline), signature],
            });

        } catch (error) {
            console.error("Error submitting pairings:", error);
            alert("Failed to submit pairings");
        } finally {
            setGeneratingPairings(false);
        }
    };

    return (
        <Card className="glass border-yellow-500/30 mb-6">
            <CardHeader className="pb-3">
                <div className="flex items-center gap-2">
                    <AlertTriangle className="h-5 w-5 text-[var(--warning)]" />
                    <CardTitle className="text-lg">Host Controls</CardTitle>
                </div>
                <CardDescription>
                    Manage your tournament. Actions require on-chain transactions.
                </CardDescription>
            </CardHeader>
            <CardContent>
                <div className="flex flex-wrap gap-4">
                    {/* Start Tournament */}
                    {tournament.status === "registration" && (
                        <Button
                            onClick={handleStartTournament}
                            disabled={isPending || isConfirming || tournament.playerCount < tournament.minPlayers || generatingPairings}
                            className="bg-[var(--success)] hover:opacity-90"
                        >
                            {(isPending || isConfirming || generatingPairings) ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <Play className="mr-2 h-4 w-4" />}
                            Start Tournament
                        </Button>
                    )}

                    {/* Submit Pairings (Swiss Only) */}
                    {tournament.status === "running" && tournament.tournament_type === 0 && (
                        <Button
                            onClick={handleSubmitPairings}
                            disabled={isPending || isConfirming || generatingPairings}
                            className="bg-[var(--info)] hover:opacity-90"
                        >
                            {(isPending || isConfirming || generatingPairings) ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <Shuffle className="mr-2 h-4 w-4" />}
                            Generate & Submit Pairings
                        </Button>
                    )}

                    {/* Status Message */}
                    {isSuccess && (
                        <div className="flex items-center text-[var(--success)] text-sm font-medium">
                            <CheckCircle2 className="mr-2 h-4 w-4" />
                            Transaction Confirmed! Refreshing...
                        </div>
                    )}
                </div>
            </CardContent>
        </Card>
    );
}
