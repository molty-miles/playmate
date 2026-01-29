import { AbsoluteFill, Sequence, interpolate, useCurrentFrame, useVideoConfig } from 'remotion';

export const TournamentHype: React.FC = () => {
    const frame = useCurrentFrame();
    const { fps } = useVideoConfig();

    const drawProgress = interpolate(frame, [0, 60], [0, 1], { extrapolateRight: 'clamp' });
    const prizePool = interpolate(frame, [360, 480], [100, 5000], { extrapolateRight: 'clamp' });

    return (
        <AbsoluteFill style={{ backgroundColor: '#1a1a1a', color: 'white', fontFamily: 'sans-serif' }}>
            <Sequence from={0}>
                <AbsoluteFill style={{ justifyContent: 'center', alignItems: 'center' }}>
                    <svg width="800" height="600" style={{ overflow: 'visible' }}>
                        {/* Bracket Lines */}
                        <path 
                            d="M 50 100 L 150 100 L 150 200 L 250 200" 
                            stroke="white" 
                            strokeWidth="5" 
                            fill="none" 
                            strokeDasharray="1000" 
                            strokeDashoffset={1000 * (1 - drawProgress)} 
                        />
                        <path 
                            d="M 50 300 L 150 300 L 150 200" 
                            stroke="white" 
                            strokeWidth="5" 
                            fill="none" 
                            strokeDasharray="1000" 
                            strokeDashoffset={1000 * (1 - drawProgress)}
                        />
                         <path 
                            d="M 250 200 L 350 200 L 350 350 L 450 350" 
                            stroke="gold" 
                            strokeWidth="5" 
                            fill="none" 
                            strokeDasharray="1000" 
                            strokeDashoffset={1000 * (1 - interpolate(frame, [60, 120], [0, 1], { extrapolateRight: 'clamp' }))}
                        />
                    </svg>
                    
                    {/* Players */}
                    {frame > 30 && (
                        <div style={{ position: 'absolute', left: 100, top: 600, fontSize: 30 }}>User123</div>
                    )}
                    {frame > 40 && (
                         <div style={{ position: 'absolute', left: 100, top: 800, fontSize: 30 }}>Grandmaster</div>
                    )}

                    {frame > 120 && (
                        <div style={{ position: 'absolute', left: 400, top: 700, fontSize: 40, color: 'gold', fontWeight: 'bold' }}>User123</div>
                    )}
                </AbsoluteFill>
            </Sequence>

            <Sequence from={360}>
                <AbsoluteFill style={{ backgroundColor: 'rgba(0,0,0,0.9)', justifyContent: 'center', alignItems: 'center' }}>
                     <h2 style={{ color: '#aaa', fontSize: 60, marginBottom: 20 }}>PRIZE POOL</h2>
                     <h1 style={{ color: 'gold', fontSize: 150, fontFamily: 'monospace' }}>
                         ${Math.floor(prizePool).toLocaleString()}
                     </h1>
                </AbsoluteFill>
            </Sequence>

            <Sequence from={480}>
                <AbsoluteFill style={{ backgroundColor: 'black', justifyContent: 'center', alignItems: 'center' }}>
                     <h1 style={{ fontSize: 80, textAlign: 'center' }}>SUNDAY SHOWDOWN.<br/>BE THERE.</h1>
                </AbsoluteFill>
            </Sequence>
        </AbsoluteFill>
    );
};
