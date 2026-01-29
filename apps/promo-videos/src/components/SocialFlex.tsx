import { AbsoluteFill, Sequence, spring, useCurrentFrame, useVideoConfig } from 'remotion';

export const SocialFlex: React.FC = () => {
    const frame = useCurrentFrame();
    const { fps } = useVideoConfig();

    const slideIn = spring({
        frame,
        fps,
        from: 1000,
        to: 0,
    });

    return (
        <AbsoluteFill style={{ backgroundColor: '#f0f0f0', justifyContent: 'center', alignItems: 'center' }}>
            <Sequence from={0} durationInFrames={510}>
                <div style={{ 
                    transform: `translateY(${slideIn}px)`,
                    width: 800, 
                    height: 500, 
                    backgroundColor: 'white', 
                    borderRadius: 20, 
                    boxShadow: '0 10px 30px rgba(0,0,0,0.1)',
                    display: 'flex',
                    flexDirection: 'column',
                    padding: 40,
                    alignItems: 'center'
                }}>
                    <div style={{ width: 150, height: 150, borderRadius: '50%', backgroundColor: '#855DCD', marginBottom: 20 }} />
                    <h1 style={{ fontFamily: 'sans-serif', margin: 0 }}>@top_player</h1>
                    <h2 style={{ color: 'green', fontSize: 60, marginTop: 20 }}>1.5 ETH</h2>
                    <p style={{ color: '#666' }}>Total Earnings</p>
                    
                    {frame > 90 && (
                        <div style={{ 
                            marginTop: 30, 
                            padding: '10px 20px', 
                            backgroundColor: '#e6f4ea', 
                            color: '#1e8e3e', 
                            borderRadius: 50, 
                            fontWeight: 'bold',
                            display: 'flex',
                            alignItems: 'center',
                            gap: 10
                        }}>
                             ✓ VERIFIED HUMAN
                        </div>
                    )}
                </div>
            </Sequence>

            <Sequence from={120}>
                 <AbsoluteFill style={{ alignItems: 'flex-end', justifyContent: 'flex-end', padding: 50 }}>
                      <div style={{ backgroundColor: '#855DCD', color: 'white', padding: 30, borderRadius: 30, marginBottom: 20, fontSize: 30 }}>
                          Rematch? ♟️
                      </div>
                 </AbsoluteFill>
            </Sequence>

             <Sequence from={150}>
                 <AbsoluteFill style={{ alignItems: 'flex-start', justifyContent: 'flex-end', padding: 50 }}>
                      <div style={{ backgroundColor: '#ddd', color: 'black', padding: 30, borderRadius: 30, marginBottom: 150, fontSize: 30 }}>
                          Gg! Sent payment.
                      </div>
                 </AbsoluteFill>
            </Sequence>
            
            <Sequence from={450}>
                 <AbsoluteFill style={{ backgroundColor: '#855DCD', justifyContent: 'center', alignItems: 'center' }}>
                      <h1 style={{ color: 'white', fontSize: 80 }}>VERIFY. PLAY. EARN.</h1>
                 </AbsoluteFill>
            </Sequence>
        </AbsoluteFill>
    );
};
