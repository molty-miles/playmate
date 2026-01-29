import { AbsoluteFill, Sequence, useCurrentFrame, interpolate } from 'remotion';

export const BrutalistPromo: React.FC = () => {
    const frame = useCurrentFrame();
    
    // Flashing background
    const bgColors = ['#e0e0e0', '#ff0000', '#e0e0e0', '#0000ff'];
    const colorIndex = Math.floor(frame / 15) % bgColors.length;
    const backgroundColor = bgColors[colorIndex];

    const marqueeX = interpolate(frame, [0, 480], [1080, -2000]);

    return (
        <AbsoluteFill style={{ backgroundColor }}>
            <Sequence from={0} durationInFrames={90}>
                <AbsoluteFill style={{ justifyContent: 'center', alignItems: 'center' }}>
                     <h1 style={{ fontSize: 250, fontFamily: 'Courier New', fontWeight: 'bold', border: '10px solid black', padding: 20, backgroundColor: 'white', boxShadow: '20px 20px 0px black' }}>
                         PLAY
                     </h1>
                </AbsoluteFill>
            </Sequence>

            <Sequence from={90} durationInFrames={90}>
                 <AbsoluteFill style={{ justifyContent: 'center', alignItems: 'center' }}>
                     <h1 style={{ fontSize: 250, fontFamily: 'Courier New', fontWeight: 'bold', border: '10px solid black', padding: 20, backgroundColor: 'black', color: 'white', boxShadow: '20px 20px 0px white' }}>
                         MATE
                     </h1>
                </AbsoluteFill>
            </Sequence>
            
            <Sequence from={180}>
                <AbsoluteFill style={{ justifyContent: 'center', alignItems: 'center' }}>
                     <button style={{ 
                         fontSize: 80, 
                         fontFamily: 'Courier New', 
                         fontWeight: 'bold', 
                         border: '5px solid black', 
                         padding: '30px 60px', 
                         backgroundColor: 'white', 
                         boxShadow: '15px 15px 0px black',
                         transform: frame > 200 && frame < 220 ? 'translate(15px, 15px)' : 'none',
                         boxShadow: frame > 200 && frame < 220 ? 'none' : '15px 15px 0px black'
                     }}>
                         START GAME
                     </button>
                </AbsoluteFill>
            </Sequence>

            <Sequence from={360}>
                 <AbsoluteFill style={{ top: '80%', height: 200, backgroundColor: 'black', justifyContent: 'center' }}>
                     <h1 style={{ 
                         color: 'white', 
                         fontSize: 100, 
                         fontFamily: 'Courier New', 
                         whiteSpace: 'nowrap',
                         transform: `translateX(${marqueeX}px)`
                     }}>
                         ONCHAIN // UNSTOPPABLE // IMMUTABLE // ONCHAIN // UNSTOPPABLE // IMMUTABLE
                     </h1>
                 </AbsoluteFill>
            </Sequence>
        </AbsoluteFill>
    );
};
