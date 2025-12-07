import { useState, useEffect } from 'react';

interface TournamentPlayer {
    user_id: string;
    wallet_address: string;
    score: number;
    buchholz_score: number;
}

interface TournamentMatch {
    id: string;
    tournament_id: string;
    round: number;
    match_index: number;
    player_a_id: string;
    player_b_id: string | null;
    result: "pending" | "player_a_wins" | "player_b_wins" | "draw";
    game_id: string | null;
    playerA?: TournamentPlayer;
    playerB?: TournamentPlayer;
}

export function useTournamentMatch(matchId: string | undefined) {
    const [match, setMatch] = useState<TournamentMatch | null>(null);
    const [loading, setLoading] = useState(false);
    const [error, setError] = useState<string | null>(null);

    useEffect(() => {
        if (!matchId) return;

        const fetchMatch = async () => {
            try {
                setLoading(true);
                setError(null);

                const apiUrl = process.env.NEXT_PUBLIC_API_URL || "http://localhost:3001";
                const response = await fetch(`${apiUrl}/api/tournaments/matches/${matchId}`);

                if (!response.ok) {
                    throw new Error("Failed to fetch match details");
                }

                const data = await response.json();
                setMatch(data.data);
            } catch (err) {
                console.error("Error fetching match:", err);
                setError(err instanceof Error ? err.message : "Failed to fetch match");
            } finally {
                setLoading(false);
            }
        };

        fetchMatch();

        // Poll for updates every 10 seconds
        const interval = setInterval(fetchMatch, 10000);
        return () => clearInterval(interval);
    }, [matchId]);

    return { match, loading, error };
}
