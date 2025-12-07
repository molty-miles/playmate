"use client";

import { useEffect, useState } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Clock, AlertCircle } from "lucide-react";
import { cn } from "@/lib/utils";

interface TournamentMoveTimerProps {
    matchId: string;
    currentTurn: "red" | "black";
    onTimeout?: () => void;
}

export function TournamentMoveTimer({ matchId, currentTurn, onTimeout }: TournamentMoveTimerProps) {
    const [timeRemaining, setTimeRemaining] = useState<number>(300000); // 5 minutes in ms
    const [isWarning, setIsWarning] = useState(false);
    const [isCritical, setIsCritical] = useState(false);

    useEffect(() => {
        // Fetch initial time remaining
        fetchTimeRemaining();

        // Update every second
        const interval = setInterval(() => {
            fetchTimeRemaining();
        }, 1000);

        return () => clearInterval(interval);
    }, [matchId]);

    useEffect(() => {
        // Warning at 1 minute
        setIsWarning(timeRemaining <= 60000 && timeRemaining > 30000);
        // Critical at 30 seconds
        setIsCritical(timeRemaining <= 30000);

        // Timeout
        if (timeRemaining <= 0 && onTimeout) {
            onTimeout();
        }
    }, [timeRemaining, onTimeout]);

    const fetchTimeRemaining = async () => {
        try {
            const apiUrl = process.env.NEXT_PUBLIC_API_URL || "http://localhost:3001";
            const response = await fetch(
                `${apiUrl}/api/tournaments/matches/${matchId}/time-remaining`
            );

            if (response.ok) {
                const data = await response.json();
                setTimeRemaining(data.data.timeRemainingMs);
            }
        } catch (err) {
            console.error("Failed to fetch time remaining:", err);
        }
    };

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
        <Card className={cn("glass border", getTimerBg())}>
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
        </Card>
    );
}
