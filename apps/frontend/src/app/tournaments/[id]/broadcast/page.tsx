import { TournamentBroadcast } from "@/components/TournamentBroadcast";

interface PageProps {
    params: {
        id: string;
    };
}

export default function BroadcastPage({ params }: PageProps) {
    return (
        <div className="min-h-screen bg-black flex items-center justify-center">
            {/* 
        We force the broadcast component to scale to fit the window 
        while maintaining 1920x1080 aspect ratio if needed, 
        or just render it directly. 
        For OBS, usually rendering full screen at 1080p is best.
      */}
            <TournamentBroadcast tournamentId={params.id} />
        </div>
    );
}
