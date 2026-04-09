"use client";

import { useEffect, useState } from "react";
import { CardContent } from "@/components/ui/card";
import { Clock, AlertCircle } from "lucide-react";
import { cn } from "@/lib/utils";
import { useExistingSocket } from "@/lib/useSocket";

interface TournamentMoveTimerProps {
    matchId: string;
    currentTurn: "red" | "black";
    onTimeout?: () => void;
}

export function TournamentMoveTimer({ matchId, currentTurn, onTimeout }: TournamentMoveTimerProps) {
    const [timeRemaining, setTimeRemaining] = useState<number>(300000); // 5 minutes in ms
    const { socket, isConnected } = useExistingSocket();

    // Subscribe to WebSocket timer updates — no HTTP polling
    useEffect(() => {
        if (!socket || !isConnected) return;

        // Join the match room and request current time
        socket.emit("join_tournament_match", { matchId });
        socket.emit("request_match_timer", { matchId });

        const handleTimerUpdate = (data: { matchId: string; timeRemainingMs: number }) => {
            if (data.matchId === matchId) {
                setTimeRemaining(data.timeRemainingMs);
            }
        };

        socket.on("tournament_match_timer_update", handleTimerUpdate);

        return () => {
            socket.off("tournament_match_timer_update", handleTimerUpdate);
        };
    }, [socket, isConnected, matchId]);

    // Local countdown between server sync events
    useEffect(() => {
        const tick = setInterval(() => {
            setTimeRemaining(prev => Math.max(0, prev - 1000));
        }, 1000);
        return () => clearInterval(tick);
    }, []);

    // Timeout callback
    useEffect(() => {
        if (timeRemaining <= 0 && onTimeout) {
            onTimeout();
        }
    }, [timeRemaining, onTimeout]);

    const isWarning = timeRemaining <= 60000 && timeRemaining > 30000;
    const isCritical = timeRemaining <= 30000;

    const formatTime = (ms: number) => {
        const totalSeconds = Math.max(0, Math.floor(ms / 1000));
        const minutes = Math.floor(totalSeconds / 60);
        const seconds = totalSeconds % 60;
        return `${minutes}:${seconds.toString().padStart(2, "0")}`;
    };

    const getTimerColor = () => {
        if (isCritical) return "text-red-500";
        if (isWarning) return "text-yellow-500";
        return "text-[color:var(--text-primary)]";
    };

    const getTimerBg = () => {
        if (isCritical) return "bg-red-500/10 border-red-500/30";
        if (isWarning) return "bg-yellow-500/10 border-yellow-500/30";
        return "bg-blue-500/10 border-blue-500/30";
    };

    return (
        <div className={cn("glass border rounded-xl", getTimerBg())}>
            <CardContent className="py-3 px-4">
                <div className="flex items-center justify-between">
                    <div className="flex items-center gap-2">
                        <Clock className={cn("h-4 w-4", getTimerColor())} />
                        <span className="text-xs text-[color:var(--text-muted)]">
                            {currentTurn === "red" ? "White" : "Black"} to move
                        </span>
                    </div>
                    <div className="flex items-center gap-2">
                        {isCritical && (
                            <AlertCircle className="h-4 w-4 text-red-500 animate-pulse" />
                        )}
                        <span className={cn("text-lg font-mono font-bold", getTimerColor())}>
                            {formatTime(timeRemaining)}
                        </span>
                    </div>
                </div>
                {isCritical && (
                    <div className="mt-2 text-xs text-red-400 font-medium">
                        ⚠️ Time running out!
                    </div>
                )}
            </CardContent>
        </div>
    );
}
