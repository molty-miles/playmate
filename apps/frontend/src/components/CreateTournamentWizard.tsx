"use client";

import { useState, useEffect } from "react";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Card, CardContent } from "@/components/ui/card";
import { Trophy, Users, CheckCircle2, ArrowRight, ArrowLeft, Loader2, Crown, Disc, Lock, Unlock, RefreshCw } from "lucide-react";
import { useWriteContract, useWaitForTransactionReceipt, useAccount, usePublicClient } from "wagmi";
import { usePrivyAuth } from "@/lib/usePrivyAuth";
import { parseUnits, keccak256, toBytes, decodeEventLog } from "viem";
import { cn } from "@/lib/utils";
import { formatDateTime24h } from "@/lib/dateTime";
import { toast } from "sonner";
import { z } from "zod";
import { useFactoryUSDCApproval } from "@/lib/useFactoryUSDCApproval";
import { parseTransactionError } from "@/lib/parseTransactionError";
import confetti from "canvas-confetti";

// Zod Schema Definition
const tournamentSchema = z.object({
    name: z.string().min(1, "Tournament name is required"),
    description: z.string().optional(),
    tournamentType: z.enum(["0", "1"]), // 0=Swiss, 1=SingleElimination
    gameType: z.enum(["checkers", "chess"]),
    maxPlayers: z.string(),
    minPlayers: z.string(),
    registrationMode: z.enum(["0", "1"]), // 0=Free, 1=Paid
    entryFee: z.string().superRefine((val, ctx) => {
        // Parent context validation will handle the "if paid" logic, 
        // but here we ensure it's a valid number if present
        if (val === "" || val === "0") return;
        const parsed = parseFloat(val);
        if (isNaN(parsed) || parsed < 0) {
            ctx.addIssue({
                code: z.ZodIssueCode.custom,
                message: "Entry fee must be a valid positive number",
            });
        }
    }),
    prizePool: z.string().superRefine((val, ctx) => {
        // Prize pool is mandatory and must be a positive number
        if (val === "" || val === "0") {
            ctx.addIssue({
                code: z.ZodIssueCode.custom,
                message: "Prize pool is required and must be greater than 0 USDC",
            });
            return;
        }
        const parsed = parseFloat(val);
        if (isNaN(parsed) || parsed <= 0) {
            ctx.addIssue({
                code: z.ZodIssueCode.custom,
                message: "Prize pool must be a valid positive number greater than 0",
            });
        }
    }),
    startDate: z.string().optional(),
    startTime24h: z.string().optional(),
    autoStart: z.boolean(),
    isPrivate: z.boolean(),
    passcode: z.string().optional(), // Validated conditionally
}).superRefine((data, ctx) => {
    // Paid tournament validation
    if (data.registrationMode === "1") {
        const fee = parseFloat(data.entryFee);
        if (isNaN(fee) || fee <= 0) {
            ctx.addIssue({
                code: z.ZodIssueCode.custom,
                message: "Paid tournaments must have an entry fee greater than 0 USDC",
                path: ["entryFee"],
            });
        }
    }
    // Private tournament validation
    if (data.isPrivate && (!data.passcode || data.passcode.length < 4)) {
        ctx.addIssue({
            code: z.ZodIssueCode.custom,
            message: "Private tournaments must have a passcode (min 4 chars)",
            path: ["passcode"],
        });
    }
    // Date/time validation: optional, but if provided must include both date and time (24h)
    const hasStartDate = !!(data.startDate && data.startDate.trim() !== "");
    const hasStartTime = !!(data.startTime24h && data.startTime24h.trim() !== "");

    if (hasStartDate || hasStartTime) {
        if (!hasStartDate) {
            ctx.addIssue({
                code: z.ZodIssueCode.custom,
                message: "Start date is required when a start time is set",
                path: ["startDate"],
            });
        }
        if (!hasStartTime) {
            ctx.addIssue({
                code: z.ZodIssueCode.custom,
                message: "Start time (HH:MM, 24h) is required when a start date is set",
                path: ["startTime24h"],
            });
        }

        const dateIsValid = !hasStartDate || /^\d{4}-\d{2}-\d{2}$/.test(data.startDate!.trim());
        const timeIsValid =
            !hasStartTime || /^([01]\d|2[0-3]):[0-5]\d$/.test(data.startTime24h!.trim());

        if (hasStartDate && !dateIsValid) {
            ctx.addIssue({
                code: z.ZodIssueCode.custom,
                message: "Start date must be in YYYY-MM-DD format",
                path: ["startDate"],
            });
        }

        if (hasStartTime && !timeIsValid) {
            ctx.addIssue({
                code: z.ZodIssueCode.custom,
                message: "Start time must be in HH:MM 24-hour format",
                path: ["startTime24h"],
            });
        }

        if (hasStartDate && hasStartTime && dateIsValid && timeIsValid) {
            const startDateTime = new Date(`${data.startDate!.trim()}T${data.startTime24h!.trim()}:00`);
            const now = new Date();

            if (isNaN(startDateTime.getTime())) {
                ctx.addIssue({
                    code: z.ZodIssueCode.custom,
                    message: "Invalid date/time",
                    path: ["startTime24h"],
                });
            } else if (startDateTime <= now) {
                ctx.addIssue({
                    code: z.ZodIssueCode.custom,
                    message: "Start time must be in the future",
                    path: ["startTime24h"],
                });
            }
        }
    }
    // P3 FIX: Validate minPlayers <= maxPlayers
    const minPlayers = parseInt(data.minPlayers);
    const maxPlayers = parseInt(data.maxPlayers);
    if (!isNaN(minPlayers) && !isNaN(maxPlayers) && minPlayers > maxPlayers) {
        ctx.addIssue({
            code: z.ZodIssueCode.custom,
            message: "Minimum players cannot exceed maximum players",
            path: ["minPlayers"],
        });
    }
});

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
        tournamentType: "0" as "0" | "1",
        gameType: "checkers" as "checkers" | "chess",
        maxPlayers: "16",
        minPlayers: "4",
        registrationMode: "0" as "0" | "1",
        entryFee: "0",
        prizePool: "",
        startDate: "", // YYYY-MM-DD
        startTime24h: "", // HH:MM (24h)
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
    const { writeContract, data: hash, isPending, error: writeError, isError: isWriteError } = useWriteContract();
    const { isLoading: isConfirming, isSuccess, isError: isTxError, error: txReceiptError } = useWaitForTransactionReceipt({
        hash,
    });

    // USDC approval for prize pool transfer to factory
    const prizePoolAmount = parseFloat(formData.prizePool) || 0;
    const {
        needsApproval,
        approveAsync,
        isApproving: isApprovingFactory,
        isConfirming: isConfirmingApproval,
        isApprovalConfirmed,
        refetchAllowance,
    } = useFactoryUSDCApproval({ amountUSDC: prizePoolAmount });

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

    // Handle write contract errors (e.g., user rejection, insufficient balance)
    useEffect(() => {
        if (isWriteError && writeError) {
            const parsedError = parseTransactionError(writeError);
            toast.error(parsedError.title, {
                description: parsedError.message + (parsedError.suggestion ? `\n${parsedError.suggestion}` : "")
            });
        }
    }, [isWriteError, writeError]);

    // Handle transaction confirmation errors
    useEffect(() => {
        if (isTxError && txReceiptError) {
            const parsedError = parseTransactionError(txReceiptError);
            toast.error(parsedError.title, {
                description: parsedError.message + (parsedError.suggestion ? `\n${parsedError.suggestion}` : "")
            });
        }
    }, [isTxError, txReceiptError]);

    // Trigger confetti on successful tournament creation
    useEffect(() => {
        if (isSuccess) {
            confetti({
                particleCount: 100,
                spread: 70,
                origin: { y: 0.6 }
            });
        }
    }, [isSuccess]);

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
                                    gameType: formData.gameType, // Pass chess/checkers from form
                                }),
                            });

                            if (response.ok) {
                                console.log('✅ Tournament synced with backend');
                                toast.success("Tournament created and synced successfully!");
                            } else {
                                console.error('❌ Failed to sync with backend:', await response.text());
                                toast.warning("Tournament created but sync with backend failed.");
                            }
                            break;
                        }
                    } catch {
                        // Not the event we're looking for, continue
                    }
                }
            } catch (err) {
                console.error('❌ Error syncing tournament:', err);
                toast.error("Error syncing tournament details.");
            }
        };

        syncTournament();
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [isSuccess, hash, publicClient, formData.gameType]);


    // Handle dialog open - require wallet connection for anonymous users
    const handleOpenDialog = () => {
        if (!address) {
            ensureWalletConnected();
            return;
        }
        setOpen(true);
    };

    const handleNext = () => {
        // Step specific validation
        try {
            if (step === 2) {
                // Validate Basic Info
                if (!formData.name) {
                    toast.error("Please enter a tournament name");
                    return;
                }
            } else if (step === 3) {
                // Validate Settings (Paid/Free, Private/Public, Prize Pool)
                // Use Zod specific refinement for just this data chunk if complex
                // Or just basic checks here since Zod runs fully on deploy
                if (formData.registrationMode === "1") {
                    const fee = parseFloat(formData.entryFee);
                    if (isNaN(fee) || fee <= 0) {
                        toast.error("Paid tournaments must have an entry fee greater than 0 USDC");
                        return;
                    }
                }
                if (formData.isPrivate && !formData.passcode) {
                    toast.error("Private tournaments require a passcode");
                    return;
                }
                // Validate Prize Pool
                const prizePool = parseFloat(formData.prizePool);
                if (!formData.prizePool || isNaN(prizePool) || prizePool <= 0) {
                    toast.error("Prize pool is required and must be greater than 0 USDC");
                    return;
                }
            }

            setStep(step + 1);
        } catch (error) {
            console.error("Validation error:", error);
            toast.error("Please check your inputs.");
        }
    };
    const handleBack = () => setStep(step - 1);

    const handleDeploy = async () => {
        if (!FACTORY_ADDRESS) {
            console.error("Factory address not set");
            toast.error("System error: Factory address not configured");
            return;
        }

        // Validate entire form with Zod
        const validationResult = tournamentSchema.safeParse(formData);

        if (!validationResult.success) {
            // Show first error error to user
            const firstError = validationResult.error.issues[0];
            toast.error(firstError.message);
            return;
        }

        const data = validationResult.data;

        try {
            const entryFeeWei = parseUnits(data.entryFee, 6); // USDC uses 6 decimals
            const prizePoolWei = parseUnits(data.prizePool, 6); // USDC uses 6 decimals

            // Check if USDC approval is needed for prize pool
            if (prizePoolWei > 0n && needsApproval) {
                console.log('🔓 USDC approval needed for factory, requesting approval...');
                toast.info("USDC approval required. Please approve the transaction in your wallet.");

                try {
                    await approveAsync();
                    toast.success("USDC approved! Now creating tournament...");
                    // Refetch to update allowance state
                    await refetchAllowance();
                    // Small delay to ensure state is updated
                    await new Promise(resolve => setTimeout(resolve, 1000));
                } catch (approvalError) {
                    console.error('❌ Approval failed:', approvalError);
                    toast.error("USDC approval failed. Please try again.");
                    return;
                }
            }

            // Calculate startTime - only if both date and time are provided
            let startTimeUnix = 0n;
            const startDateValue = data.startDate?.trim();
            const startTimeValue = data.startTime24h?.trim();

            if (startDateValue && startTimeValue) {
                const startDateTime = new Date(`${startDateValue}T${startTimeValue}:00`);
                if (!isNaN(startDateTime.getTime())) {
                    startTimeUnix = BigInt(Math.floor(startDateTime.getTime() / 1000));
                }
            }

            const config = {
                tournamentType: parseInt(data.tournamentType),
                name: data.name,
                description: data.description || "",
                maxPlayers: BigInt(data.maxPlayers),
                registrationMode: parseInt(data.registrationMode),
                entryFee: entryFeeWei,
                startTime: startTimeUnix,
                endTime: 0n, // Optional
                host: address || "0x0000000000000000000000000000000000000000",
                gameAddress: (data.gameType === "checkers"
                    ? process.env.NEXT_PUBLIC_CHECKERS_GAME_ADDRESS
                    : process.env.NEXT_PUBLIC_CHESS_GAME_ADDRESS) as `0x${string}` || "0x0000000000000000000000000000000000000000",
                seedingMode: 0,
                whitelist: [],
                passcodeHash: data.isPrivate && data.passcode
                    ? keccak256(toBytes(data.passcode))
                    : "0x0000000000000000000000000000000000000000000000000000000000000000" as `0x${string}`,
                prizes: {
                    firstPlaceBps: 5000n,
                    secondPlaceBps: 2500n,
                    thirdPlaceBps: 1500n,
                    fourthPlaceBps: 0n,
                    platformFeeBps: 1000n
                },
                autoStart: data.autoStart,
                minPlayers: BigInt(data.minPlayers),
                seedList: [],
                bracketSize: BigInt(data.maxPlayers)
            };

            writeContract({
                address: FACTORY_ADDRESS,
                abi: FACTORY_ABI,
                functionName: "createTournament",
                args: [config, prizePoolWei],
            });
        } catch (error) {
            console.error("Error preparing transaction:", error);
            toast.error("Failed to prepare transaction. Check console for details.");
        }
    };

    return (
        <>
            <Button
                onClick={handleOpenDialog}
                className="bg-gradient-to-r from-blue-600 to-blue-700 hover:from-blue-700 hover:to-blue-800 text-white shadow-lg hover:shadow-xl border border-blue-500/50 transition-all duration-200 font-semibold"
            >
                Create Tournament
            </Button>
            <Dialog open={open} onOpenChange={setOpen}>
                <DialogContent className="sm:max-w-[600px] bg-[color:var(--card-bg)] border-2 border-[color:var(--border)] shadow-2xl">
                    <DialogHeader className="border-b border-[color:var(--border)] pb-4">
                        <DialogTitle className="text-2xl font-bold text-[color:var(--text-primary)]">Create Tournament</DialogTitle>
                    </DialogHeader>

                    <div className="py-4">
                        {/* Progress Steps */}
                        <div className="flex items-center justify-between mb-8 px-2">
                            {[1, 2, 3, 4].map((i) => (
                                <div key={i} className="flex flex-col items-center gap-2 relative z-10">
                                    <div className={cn(
                                        "w-10 h-10 rounded-full flex items-center justify-center text-sm font-bold transition-all duration-200 border-2 shadow-sm",
                                        step >= i
                                            ? "bg-blue-600 border-blue-500 text-white shadow-blue-500/20"
                                            : "bg-[color:var(--surface-muted)] border-[color:var(--border)] text-[color:var(--text-muted)]"
                                    )}>
                                        {step > i ? <CheckCircle2 className="h-5 w-5" /> : i}
                                    </div>
                                    <span className={cn(
                                        "text-xs font-medium transition-colors duration-200",
                                        step >= i ? "text-blue-500" : "text-[color:var(--text-muted)]"
                                    )}>
                                        {i === 1 ? "Format" : i === 2 ? "Details" : i === 3 ? "Settings" : "Review"}
                                    </span>
                                </div>
                            ))}
                            {/* Connecting Line - simplified for now */}
                            <div className="absolute left-0 right-0 top-6 h-0.5 bg-[color:var(--border)] -z-0 mx-6 hidden" />
                        </div>

                        {/* Step 1: Type & Game */}
                        {step === 1 && (
                            <div className="space-y-4">
                                <div className="space-y-2">
                                    <Label>Tournament Format</Label>
                                    <div className="grid grid-cols-2 gap-3">
                                        <Card
                                            className={cn(
                                                "cursor-pointer transition-all duration-200 border-2",
                                                formData.tournamentType === "0"
                                                    ? "border-blue-500 bg-blue-500/20 shadow-md"
                                                    : "border-[color:var(--border)] bg-[color:var(--card-bg)] hover:border-blue-400/50"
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
                                                "cursor-pointer transition-all duration-200 border-2",
                                                formData.tournamentType === "1"
                                                    ? "border-blue-500 bg-blue-500/20 shadow-md"
                                                    : "border-[color:var(--border)] bg-[color:var(--card-bg)] hover:border-blue-400/50"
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
                                                "cursor-pointer transition-all duration-200 border-2",
                                                formData.gameType === "checkers"
                                                    ? "border-blue-500 bg-blue-500/20 shadow-md"
                                                    : "border-[color:var(--border)] bg-[color:var(--card-bg)] hover:border-blue-400/50"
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
                                                "cursor-pointer transition-all duration-200 border-2",
                                                formData.gameType === "chess"
                                                    ? "border-blue-500 bg-blue-500/20 shadow-md"
                                                    : "border-[color:var(--border)] bg-[color:var(--card-bg)] hover:border-blue-400/50"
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
                                    <Label>Start Date & Time (Optional)</Label>
                                    <div className="grid grid-cols-2 gap-3">
                                        <div className="space-y-1">
                                            <Label className="text-xs text-gray-400">Date (YYYY-MM-DD)</Label>
                                            <Input
                                                type="date"
                                                value={formData.startDate}
                                                onChange={(e) => setFormData({ ...formData, startDate: e.target.value })}
                                            />
                                        </div>
                                        <div className="space-y-1">
                                            <Label className="text-xs text-gray-400">Time (24h HH:MM)</Label>
                                            <Input
                                                type="time"
                                                lang="en-GB"
                                                step={60}
                                                value={formData.startTime24h}
                                                onChange={(e) => setFormData({ ...formData, startTime24h: e.target.value })}
                                                placeholder="HH:MM"
                                                pattern="^([01][0-9]|2[0-3]):[0-5][0-9]$"
                                            />
                                        </div>
                                    </div>
                                    <p className="text-xs text-gray-400">Leave both empty for immediate start, or select a future date/time</p>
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
                                            className={cn("w-full transition-all duration-200", formData.registrationMode === "0" ? "bg-blue-600 hover:bg-blue-700 text-white shadow-md" : "hover:border-blue-500 hover:text-blue-500")}
                                        >
                                            Free Entry
                                        </Button>
                                        <Button
                                            variant={formData.registrationMode === "1" ? "default" : "outline"}
                                            onClick={() => setFormData({ ...formData, registrationMode: "1", entryFee: formData.entryFee === "0" ? "" : formData.entryFee })}
                                            className={cn("w-full transition-all duration-200", formData.registrationMode === "1" ? "bg-blue-600 hover:bg-blue-700 text-white shadow-md" : "hover:border-blue-500 hover:text-blue-500")}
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
                                            className={cn(
                                                (formData.entryFee === "" || formData.entryFee === "0" || parseFloat(formData.entryFee) <= 0)
                                                    ? "border-red-500 focus-visible:ring-red-500"
                                                    : ""
                                            )}
                                        />
                                        {(formData.entryFee === "" || formData.entryFee === "0" || parseFloat(formData.entryFee) <= 0) && (
                                            <p className="text-xs text-red-500">Paid tournaments must have an entry fee greater than 0.</p>
                                        )}
                                    </div>
                                )}

                                {/* Prize Pool - Mandatory */}
                                <div className="space-y-2">
                                    <Label>Prize Pool (USDC) <span className="text-red-500">*</span></Label>
                                    <Input
                                        type="number"
                                        step="0.01"
                                        placeholder="e.g. 100"
                                        value={formData.prizePool}
                                        onChange={(e) => setFormData({ ...formData, prizePool: e.target.value })}
                                        className={cn(
                                            (formData.prizePool === "" || formData.prizePool === "0" || parseFloat(formData.prizePool) <= 0)
                                                ? "border-red-500 focus-visible:ring-red-500"
                                                : ""
                                        )}
                                    />
                                    {(formData.prizePool === "" || formData.prizePool === "0" || parseFloat(formData.prizePool) <= 0) && (
                                        <p className="text-xs text-red-500">Prize pool is required and must be greater than 0 USDC.</p>
                                    )}
                                    <p className="text-xs text-gray-400">The total prize pool you will provide for this tournament.</p>
                                </div>

                                {/* Tournament Access */}
                                <div className="space-y-2">
                                    <Label>Tournament Access</Label>
                                    <div className="grid grid-cols-2 gap-4">
                                        <Button
                                            variant={!formData.isPrivate ? "default" : "outline"}
                                            onClick={() => setFormData({ ...formData, isPrivate: false, passcode: "" })}
                                            className={cn("w-full gap-2 transition-all duration-200", !formData.isPrivate ? "bg-blue-600 hover:bg-blue-700 text-white shadow-md" : "hover:border-blue-500 hover:text-blue-500")}
                                        >
                                            <Unlock className="h-4 w-4" />
                                            Public
                                        </Button>
                                        <Button
                                            variant={formData.isPrivate ? "default" : "outline"}
                                            onClick={() => setFormData({ ...formData, isPrivate: true })}
                                            className={cn("w-full gap-2 transition-all duration-200", formData.isPrivate ? "bg-blue-600 hover:bg-blue-700 text-white shadow-md" : "hover:border-blue-500 hover:text-blue-500")}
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
                                <Card className="bg-[color:var(--card-bg)] border-2 border-[color:var(--border)] shadow-lg">
                                    <CardContent className="pt-6 space-y-2 text-sm">
                                        <div className="flex justify-between">
                                            <span className="text-gray-400">Name:</span>
                                            <span className="font-bold">{formData.name}</span>
                                        </div>
                                        <div className="flex justify-between">
                                            <span className="text-gray-400">Game:</span>
                                            <span className="flex items-center gap-1">
                                                {formData.gameType === "chess" ? (
                                                    <><Crown className="h-3 w-3 text-blue-500" /> Chess</>
                                                ) : (
                                                    <><Disc className="h-3 w-3 text-red-500" /> Checkers</>
                                                )}
                                            </span>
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
                                            <span className="text-gray-400">Prize Pool:</span>
                                            <span className="font-bold text-green-500">{formData.prizePool} USDC</span>
                                        </div>
                                        <div className="flex justify-between">
                                            <span className="text-gray-400">Start Time:</span>
                                            <span>
                                                {(() => {
                                                    const startDateValue = formData.startDate.trim();
                                                    const startTimeValue = formData.startTime24h.trim();

                                                    if (!startDateValue || !startTimeValue) return "Immediate";

                                                    const startDateTime = new Date(`${startDateValue}T${startTimeValue}:00`);
                                                    if (Number.isNaN(startDateTime.getTime())) return "Immediate";

                                                    return formatDateTime24h(startDateTime.toISOString());
                                                })()}
                                            </span>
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
                                        className="w-full bg-gradient-to-r from-green-600 to-green-700 hover:from-green-700 hover:to-green-800 text-white shadow-lg hover:shadow-xl border border-green-500/50 transition-all duration-200 mt-4 font-semibold text-lg py-6"
                                        onClick={handleDeploy}
                                        disabled={isPending || isConfirming || isApprovingFactory || isConfirmingApproval}
                                    >
                                        {isApprovingFactory ? (
                                            <>
                                                <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                                                Approving USDC...
                                            </>
                                        ) : isConfirmingApproval ? (
                                            <>
                                                <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                                                Confirming Approval...
                                            </>
                                        ) : isPending || isConfirming ? (
                                            <>
                                                <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                                                Creating...
                                            </>
                                        ) : needsApproval && prizePoolAmount > 0 ? (
                                            "Approve USDC & Create Tournament"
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
                            <Button onClick={handleNext}
                                className="bg-gradient-to-r from-blue-600 to-blue-700 hover:from-blue-700 hover:to-blue-800 text-white shadow-md hover:shadow-lg transition-all duration-200"
                                disabled={
                                    (!formData.name && step === 2) ||
                                    (step === 3 && (
                                        (formData.registrationMode === "1" && (formData.entryFee === "" || formData.entryFee === "0" || parseFloat(formData.entryFee) <= 0)) ||
                                        (formData.prizePool === "" || formData.prizePool === "0" || parseFloat(formData.prizePool) <= 0)
                                    ))
                                }>
                                Next <ArrowRight className="ml-2 h-4 w-4" />
                            </Button>
                        )}
                    </DialogFooter>
                </DialogContent>
            </Dialog>
        </>
    );
}
