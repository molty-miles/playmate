"use client";

import { useState, useEffect } from "react";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger, DialogFooter } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Card, CardContent } from "@/components/ui/card";
import { Tabs, TabsList, TabsTrigger, TabsContent } from "@/components/ui/tabs";
import { Trophy, Users, Calendar, Coins, CheckCircle2, ArrowRight, ArrowLeft, Loader2, Crown, Disc } from "lucide-react";
import { useWriteContract, useWaitForTransactionReceipt, useAccount, usePublicClient } from "wagmi";
import { usePrivyAuth } from "@/lib/usePrivyAuth";
import { parseUnits, keccak256, toBytes, decodeEventLog } from "viem";
import { cn } from "@/lib/utils";
import { Lock, Unlock, RefreshCw } from "lucide-react";

// Minimal ABI for TournamentFactory
const FACTORY_ABI = [
    {
        inputs: [
            {
                components: [
                    { name: "tournamentType", type: "uint8" },
                    { name: "name", type: "string" },
                    { name: "description", type: "string" },
                    { name: "maxPlayers", type: "uint256" },
                    { name: "registrationMode", type: "uint8" },
                    { name: "entryFee", type: "uint256" },
                    { name: "startTime", type: "uint256" },
                    { name: "endTime", type: "uint256" },
                    { name: "host", type: "address" },
                    { name: "gameAddress", type: "address" },
                    { name: "seedingMode", type: "uint8" },
                    { name: "whitelist", type: "address[]" },
                    { name: "passcodeHash", type: "bytes32" },
                    {
                        components: [
                            { name: "firstPlaceBps", type: "uint256" },
                            { name: "secondPlaceBps", type: "uint256" },
                            { name: "thirdPlaceBps", type: "uint256" },
                            { name: "fourthPlaceBps", type: "uint256" },
                            { name: "platformFeeBps", type: "uint256" }
                        ],
                        name: "prizes",
                        type: "tuple"
                    },
                    { name: "autoStart", type: "bool" },
                    { name: "minPlayers", type: "uint256" },
                    { name: "seedList", type: "address[]" },
                    { name: "bracketSize", type: "uint256" }
                ],
                name: "params",
                type: "tuple"
            },
            { name: "initialPrizePool", type: "uint256" }
        ],
        name: "createTournament",
        outputs: [{ name: "", type: "uint256" }],
        stateMutability: "payable",
        type: "function"
    }
] as const;

const FACTORY_ADDRESS = process.env.NEXT_PUBLIC_TOURNAMENT_FACTORY_ADDRESS as `0x${string}`;

export function CreateTournamentWizard() {
    const [open, setOpen] = useState(false);
    const [step, setStep] = useState(1);
    const [formData, setFormData] = useState({
        name: "",
        description: "",
        tournamentType: "0", // 0=Swiss, 1=SingleElimination
        gameType: "checkers",
        maxPlayers: "16",
        registrationMode: "0", // 0=Free, 1=Paid
        entryFee: "0",
        startTime: "",
        minPlayers: "4",
        autoStart: false,
        isPrivate: false,
        passcode: "",
    });

    // Generate a random 8-character passcode
    const generatePasscode = () => {
        const chars = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
        let code = "";
        for (let i = 0; i < 8; i++) {
            code += chars[Math.floor(Math.random() * chars.length)];
        }
        return code;
    };

    const { address } = useAccount();
    const { ensureWalletConnected } = usePrivyAuth();
    const publicClient = usePublicClient();
    const { writeContract, data: hash, isPending } = useWriteContract();
    const { isLoading: isConfirming, isSuccess } = useWaitForTransactionReceipt({
        hash,
    });

    // TournamentCreated event ABI for decoding
    const TOURNAMENT_CREATED_EVENT = {
        type: 'event' as const,
        name: 'TournamentCreated',
        inputs: [
            { name: 'tournamentId', type: 'uint256', indexed: true },
            { name: 'tournamentAddress', type: 'address', indexed: true },
            { name: 'vaultAddress', type: 'address', indexed: true },
            { name: 'tournamentType', type: 'uint8', indexed: false },
            { name: 'creator', type: 'address', indexed: false },
        ],
    };

    // Sync with backend after tournament creation is confirmed
    useEffect(() => {
        if (!isSuccess || !hash || !publicClient) return;

        const syncTournament = async () => {
            try {
                console.log('🔄 Tournament created, syncing with backend...');

                // Get transaction receipt to decode event
                const receipt = await publicClient.getTransactionReceipt({ hash });

                // Find TournamentCreated event in logs
                for (const log of receipt.logs) {
                    try {
                        const decoded = decodeEventLog({
                            abi: [TOURNAMENT_CREATED_EVENT],
                            data: log.data,
                            topics: log.topics,
                        });

                        if (decoded.eventName === 'TournamentCreated') {
                            const args = decoded.args as {
                                tournamentId: bigint;
                                tournamentAddress: `0x${string}`;
                                vaultAddress: `0x${string}`;
                                tournamentType: number;
                                creator: `0x${string}`;
                            };

                            console.log('📋 Decoded TournamentCreated event:', args);

                            // Call backend sync endpoint
                            const apiUrl = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:3001';
                            const response = await fetch(`${apiUrl}/api/tournaments/sync`, {
                                method: 'POST',
                                headers: { 'Content-Type': 'application/json' },
                                body: JSON.stringify({
                                    contractTournamentId: args.tournamentId.toString(),
                                    contractAddress: args.tournamentAddress,
                                    creatorAddress: args.creator,
                                    tournamentType: args.tournamentType,
                                }),
                            });

                            if (response.ok) {
                                console.log('✅ Tournament synced with backend');
                            } else {
                                console.error('❌ Failed to sync with backend:', await response.text());
                            }
                            break;
                        }
                    } catch {
                        // Not the event we're looking for, continue
                    }
                }
            } catch (err) {
                console.error('❌ Error syncing tournament:', err);
            }
        };

        syncTournament();
    }, [isSuccess, hash, publicClient]);


    // Handle dialog open - require wallet connection for anonymous users
    const handleOpenDialog = () => {
        if (!address) {
            ensureWalletConnected();
            return;
        }
        setOpen(true);
    };

    const handleNext = () => setStep(step + 1);
    const handleBack = () => setStep(step - 1);

    const handleDeploy = () => {
        if (!FACTORY_ADDRESS) {
            console.error("Factory address not set");
            return;
        }

        const entryFeeWei = parseUnits(formData.entryFee, 6); // Assuming USDC 6 decimals, but if ETH use 18. Let's assume USDC for now as per backend.
        // Actually, if it's ETH/Native, it's 18. If it's ERC20, it depends.
        // For this MVP, let's assume Native ETH for simplicity or 18 decimals.
        // Wait, backend said USDC (6). Let's stick to 18 for native if "Free" or "Paid" implies native?
        // The contract takes `entryFee` as uint256.
        // Let's assume 18 decimals for now to be safe with ETH.

        const config = {
            tournamentType: parseInt(formData.tournamentType),
            name: formData.name,
            description: formData.description,
            maxPlayers: BigInt(formData.maxPlayers),
            registrationMode: parseInt(formData.registrationMode),
            entryFee: parseUnits(formData.entryFee, 6), // USDC uses 6 decimals
            startTime: formData.startTime ? BigInt(Math.floor(new Date(formData.startTime).getTime() / 1000)) : 0n,
            endTime: 0n, // Optional
            host: address || "0x0000000000000000000000000000000000000000", // Set host to current user
            gameAddress: (formData.gameType === "checkers"
                ? process.env.NEXT_PUBLIC_CHECKERS_GAME_ADDRESS
                : process.env.NEXT_PUBLIC_CHESS_GAME_ADDRESS) as `0x${string}` || "0x0000000000000000000000000000000000000000",
            seedingMode: 0,
            whitelist: [],
            passcodeHash: formData.isPrivate && formData.passcode
                ? keccak256(toBytes(formData.passcode))
                : "0x0000000000000000000000000000000000000000000000000000000000000000" as `0x${string}`,
            prizes: {
                firstPlaceBps: 5000n,
                secondPlaceBps: 2500n,
                thirdPlaceBps: 1500n,
                fourthPlaceBps: 0n,
                platformFeeBps: 1000n
            },
            autoStart: formData.autoStart,
            minPlayers: BigInt(formData.minPlayers),
            seedList: [],
            bracketSize: BigInt(formData.maxPlayers)
        };

        writeContract({
            address: FACTORY_ADDRESS,
            abi: FACTORY_ABI,
            functionName: "createTournament",
            args: [config, 0n], // 0 initial prize pool for now
        });
    };

    return (
        <>
            <Button
                onClick={handleOpenDialog}
                className="bg-[color:var(--primary)] text-white hover:brightness-110"
            >
                Create Tournament
            </Button>
            <Dialog open={open} onOpenChange={setOpen}>
                <DialogContent className="sm:max-w-[600px] glass border-[color:var(--border)]">
                    <DialogHeader>
                        <DialogTitle>Create Tournament</DialogTitle>
                    </DialogHeader>

                    <div className="py-4">
                        {/* Progress Steps */}
                        <div className="flex items-center justify-between mb-6 px-2">
                            {[1, 2, 3, 4].map((i) => (
                                <div key={i} className="flex flex-col items-center gap-1">
                                    <div className={cn(
                                        "w-8 h-8 rounded-full flex items-center justify-center text-xs font-bold transition-all",
                                        step >= i ? "bg-[color:var(--primary)] text-white" : "bg-gray-800 text-gray-500"
                                    )}>
                                        {i}
                                    </div>
                                    <span className="text-[10px] text-gray-400">
                                        {i === 1 ? "Type" : i === 2 ? "Details" : i === 3 ? "Settings" : "Review"}
                                    </span>
                                </div>
                            ))}
                        </div>

                        {/* Step 1: Type & Game */}
                        {step === 1 && (
                            <div className="space-y-4">
                                <div className="space-y-2">
                                    <Label>Tournament Format</Label>
                                    <div className="grid grid-cols-2 gap-3">
                                        <Card
                                            className={cn(
                                                "cursor-pointer hover:border-[color:var(--primary)] transition-all",
                                                formData.tournamentType === "0" ? "border-[color:var(--primary)] bg-[color:var(--primary)]/10" : "glass"
                                            )}
                                            onClick={() => setFormData({ ...formData, tournamentType: "0" })}
                                        >
                                            <CardContent className="flex flex-col items-center justify-center p-4 text-center">
                                                <Trophy className="h-6 w-6 mb-2 text-yellow-500" />
                                                <h3 className="text-sm font-bold">Swiss System</h3>
                                                <p className="text-[10px] text-gray-400 mt-0.5">Non-elimination. Play all rounds.</p>
                                            </CardContent>
                                        </Card>
                                        <Card
                                            className={cn(
                                                "cursor-pointer hover:border-[color:var(--primary)] transition-all",
                                                formData.tournamentType === "1" ? "border-[color:var(--primary)] bg-[color:var(--primary)]/10" : "glass"
                                            )}
                                            onClick={() => setFormData({ ...formData, tournamentType: "1" })}
                                        >
                                            <CardContent className="flex flex-col items-center justify-center p-4 text-center">
                                                <Users className="h-6 w-6 mb-2 text-blue-500" />
                                                <h3 className="text-sm font-bold">Single Elim</h3>
                                                <p className="text-[10px] text-gray-400 mt-0.5">Bracket style. Lose and go home.</p>
                                            </CardContent>
                                        </Card>
                                    </div>
                                </div>

                                <div className="space-y-2">
                                    <Label>Game</Label>
                                    <div className="grid grid-cols-2 gap-3">
                                        <Card
                                            className={cn(
                                                "cursor-pointer hover:border-[color:var(--primary)] transition-all",
                                                formData.gameType === "checkers" ? "border-[color:var(--primary)] bg-[color:var(--primary)]/10" : "glass"
                                            )}
                                            onClick={() => setFormData({ ...formData, gameType: "checkers" })}
                                        >
                                            <CardContent className="flex flex-col items-center justify-center p-4 text-center">
                                                <Disc className="h-6 w-6 mb-2 text-red-500" />
                                                <h3 className="text-sm font-bold">Checkers</h3>
                                            </CardContent>
                                        </Card>
                                        <Card
                                            className={cn(
                                                "cursor-pointer hover:border-[color:var(--primary)] transition-all",
                                                formData.gameType === "chess" ? "border-[color:var(--primary)] bg-[color:var(--primary)]/10" : "glass"
                                            )}
                                            onClick={() => setFormData({ ...formData, gameType: "chess" })}
                                        >
                                            <CardContent className="flex flex-col items-center justify-center p-4 text-center">
                                                <Crown className="h-6 w-6 mb-2 text-blue-500" />
                                                <h3 className="text-sm font-bold">Chess</h3>
                                            </CardContent>
                                        </Card>
                                    </div>
                                </div>
                            </div>
                        )}

                        {/* Step 2: Details */}
                        {step === 2 && (
                            <div className="space-y-4">
                                <div className="space-y-2">
                                    <Label>Tournament Name</Label>
                                    <Input
                                        placeholder="e.g. Saturday Checkers Clash"
                                        value={formData.name}
                                        onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                                    />
                                </div>
                                <div className="space-y-2">
                                    <Label>Description</Label>
                                    <Textarea
                                        placeholder="Describe your tournament..."
                                        value={formData.description}
                                        onChange={(e) => setFormData({ ...formData, description: e.target.value })}
                                    />
                                </div>
                                <div className="space-y-2">
                                    <Label>Start Time (Optional)</Label>
                                    <Input
                                        type="datetime-local"
                                        value={formData.startTime}
                                        onChange={(e) => setFormData({ ...formData, startTime: e.target.value })}
                                    />
                                </div>
                            </div>
                        )}

                        {/* Step 3: Settings */}
                        {step === 3 && (
                            <div className="space-y-4">
                                <div className="grid grid-cols-2 gap-4">
                                    <div className="space-y-2">
                                        <Label>Max Players</Label>
                                        <Select
                                            value={formData.maxPlayers}
                                            onValueChange={(v) => setFormData({ ...formData, maxPlayers: v })}
                                        >
                                            <SelectTrigger>
                                                <SelectValue />
                                            </SelectTrigger>
                                            <SelectContent>
                                                <SelectItem value="4">4 Players</SelectItem>
                                                <SelectItem value="8">8 Players</SelectItem>
                                                <SelectItem value="16">16 Players</SelectItem>
                                                <SelectItem value="32">32 Players</SelectItem>
                                                <SelectItem value="64">64 Players</SelectItem>
                                            </SelectContent>
                                        </Select>
                                    </div>
                                    <div className="space-y-2">
                                        <Label>Min Players</Label>
                                        <Select
                                            value={formData.minPlayers}
                                            onValueChange={(v) => setFormData({ ...formData, minPlayers: v })}
                                        >
                                            <SelectTrigger>
                                                <SelectValue />
                                            </SelectTrigger>
                                            <SelectContent>
                                                <SelectItem value="2">2 Players</SelectItem>
                                                <SelectItem value="4">4 Players</SelectItem>
                                                <SelectItem value="8">8 Players</SelectItem>
                                            </SelectContent>
                                        </Select>
                                    </div>
                                </div>

                                <div className="space-y-2">
                                    <Label>Registration Mode</Label>
                                    <div className="grid grid-cols-2 gap-4">
                                        <Button
                                            variant={formData.registrationMode === "0" ? "default" : "outline"}
                                            onClick={() => setFormData({ ...formData, registrationMode: "0", entryFee: "0" })}
                                            className="w-full"
                                        >
                                            Free Entry
                                        </Button>
                                        <Button
                                            variant={formData.registrationMode === "1" ? "default" : "outline"}
                                            onClick={() => setFormData({ ...formData, registrationMode: "1" })}
                                            className="w-full"
                                        >
                                            Paid Entry
                                        </Button>
                                    </div>
                                </div>

                                {formData.registrationMode === "1" && (
                                    <div className="space-y-2">
                                        <Label>Entry Fee (USDC)</Label>
                                        <Input
                                            type="number"
                                            step="0.001"
                                            value={formData.entryFee}
                                            onChange={(e) => setFormData({ ...formData, entryFee: e.target.value })}
                                        />
                                    </div>
                                )}

                                {/* Tournament Access */}
                                <div className="space-y-2">
                                    <Label>Tournament Access</Label>
                                    <div className="grid grid-cols-2 gap-4">
                                        <Button
                                            variant={!formData.isPrivate ? "default" : "outline"}
                                            onClick={() => setFormData({ ...formData, isPrivate: false, passcode: "" })}
                                            className="w-full gap-2"
                                        >
                                            <Unlock className="h-4 w-4" />
                                            Public
                                        </Button>
                                        <Button
                                            variant={formData.isPrivate ? "default" : "outline"}
                                            onClick={() => setFormData({ ...formData, isPrivate: true })}
                                            className="w-full gap-2"
                                        >
                                            <Lock className="h-4 w-4" />
                                            Private
                                        </Button>
                                    </div>
                                </div>

                                {formData.isPrivate && (
                                    <div className="space-y-2">
                                        <Label>Access Passcode</Label>
                                        <div className="flex gap-2">
                                            <Input
                                                placeholder="Enter or generate passcode"
                                                value={formData.passcode}
                                                onChange={(e) => setFormData({ ...formData, passcode: e.target.value.toUpperCase() })}
                                                className="font-mono tracking-widest"
                                            />
                                            <Button
                                                type="button"
                                                variant="outline"
                                                size="icon"
                                                onClick={() => setFormData({ ...formData, passcode: generatePasscode() })}
                                                title="Generate passcode"
                                            >
                                                <RefreshCw className="h-4 w-4" />
                                            </Button>
                                        </div>
                                        <p className="text-xs text-gray-400">Share this passcode with invited players only.</p>
                                    </div>
                                )}
                            </div>
                        )}

                        {/* Step 4: Review */}
                        {step === 4 && (
                            <div className="space-y-4">
                                <Card className="glass">
                                    <CardContent className="pt-6 space-y-2 text-sm">
                                        <div className="flex justify-between">
                                            <span className="text-gray-400">Name:</span>
                                            <span className="font-bold">{formData.name}</span>
                                        </div>
                                        <div className="flex justify-between">
                                            <span className="text-gray-400">Type:</span>
                                            <span>{formData.tournamentType === "0" ? "Swiss System" : "Single Elimination"}</span>
                                        </div>
                                        <div className="flex justify-between">
                                            <span className="text-gray-400">Players:</span>
                                            <span>{formData.minPlayers} - {formData.maxPlayers}</span>
                                        </div>
                                        <div className="flex justify-between">
                                            <span className="text-gray-400">Entry Fee:</span>
                                            <span>{formData.registrationMode === "0" ? "Free" : `${formData.entryFee} USDC`}</span>
                                        </div>
                                        <div className="flex justify-between">
                                            <span className="text-gray-400">Access:</span>
                                            <span className="flex items-center gap-1">
                                                {formData.isPrivate ? (
                                                    <><Lock className="h-3 w-3" /> Private</>
                                                ) : (
                                                    <><Unlock className="h-3 w-3" /> Public</>
                                                )}
                                            </span>
                                        </div>
                                        {formData.isPrivate && formData.passcode && (
                                            <div className="flex justify-between">
                                                <span className="text-gray-400">Passcode:</span>
                                                <span className="font-mono tracking-widest text-[color:var(--primary)]">{formData.passcode}</span>
                                            </div>
                                        )}
                                    </CardContent>
                                </Card>

                                {isSuccess ? (
                                    <div className="text-center text-green-500 py-4">
                                        <CheckCircle2 className="h-12 w-12 mx-auto mb-2" />
                                        <p>Tournament Created Successfully!</p>
                                        <Button onClick={() => setOpen(false)} className="mt-4">Close</Button>
                                    </div>
                                ) : (
                                    <Button
                                        className="w-full bg-[color:var(--success)] hover:brightness-110 mt-4"
                                        onClick={handleDeploy}
                                        disabled={isPending || isConfirming}
                                    >
                                        {isPending || isConfirming ? (
                                            <>
                                                <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                                                Creating...
                                            </>
                                        ) : (
                                            "Create Tournament"
                                        )}
                                    </Button>
                                )}
                            </div>
                        )}
                    </div>

                    <DialogFooter className="flex justify-between sm:justify-between">
                        {step > 1 && !isSuccess && (
                            <Button variant="ghost" onClick={handleBack}>
                                <ArrowLeft className="mr-2 h-4 w-4" /> Back
                            </Button>
                        )}
                        {step < 4 && (
                            <Button onClick={handleNext} disabled={!formData.name && step === 2}>
                                Next <ArrowRight className="ml-2 h-4 w-4" />
                            </Button>
                        )}
                    </DialogFooter>
                </DialogContent>
            </Dialog>
        </>
    );
}
