import { AbsoluteFill, Sequence, interpolate, useCurrentFrame, useVideoConfig } from 'remotion';

export const HighStakesThriller: React.FC = () => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();

  // Opacity for first text
  const opacity1 = interpolate(frame, [0, 30, 80, 90], [0, 1, 1, 0]);
  
  // Glitch effect for second text
  const glitchOffset = Math.sin(frame) * 5;
  const opacity2 = interpolate(frame, [90, 120, 170, 180], [0, 1, 1, 0]);

  return (
    <AbsoluteFill style={{ backgroundColor: 'black' }}>
      <Sequence from={0} durationInFrames={90}>
        <AbsoluteFill style={{ justifyContent: 'center', alignItems: 'center' }}>
          <h1 style={{ color: 'white', fontFamily: 'sans-serif', opacity: opacity1, fontSize: 80 }}>
            PUT YOUR MONEY...
          </h1>
        </AbsoluteFill>
      </Sequence>

      <Sequence from={90} durationInFrames={90}>
        <AbsoluteFill style={{ justifyContent: 'center', alignItems: 'center' }}>
          <h1 style={{ 
            color: 'red', 
            fontFamily: 'sans-serif', 
            opacity: opacity2, 
            fontSize: 80,
            transform: `translate(${glitchOffset}px, ${-glitchOffset}px)`
          }}>
            WHERE YOUR MOUTH IS.
          </h1>
        </AbsoluteFill>
      </Sequence>

      <Sequence from={180} durationInFrames={150}>
        <AbsoluteFill style={{ flexDirection: 'row' }}>
          <div style={{ flex: 1, backgroundColor: '#111', display: 'flex', justifyContent: 'center', alignItems: 'center' }}>
            <h2 style={{ color: 'red', fontSize: 60 }}>-$50.00</h2>
          </div>
          <div style={{ flex: 1, backgroundColor: '#222', display: 'flex', justifyContent: 'center', alignItems: 'center' }}>
             <h2 style={{ color: 'white', fontSize: 50 }}>GAME STAKED</h2>
          </div>
        </AbsoluteFill>
      </Sequence>
      
      <Sequence from={330} durationInFrames={150}>
         <AbsoluteFill style={{ justifyContent: 'center', alignItems: 'center', backgroundColor: '#000' }}>
            <h1 style={{ color: 'white', fontSize: 100 }}>[ MONTAGE ]</h1>
         </AbsoluteFill>
      </Sequence>

      <Sequence from={480} durationInFrames={180}>
         <AbsoluteFill style={{ justifyContent: 'center', alignItems: 'center' }}>
             <h1 style={{ color: 'gold', fontSize: 120 }}>YOU WON</h1>
             <h2 style={{ color: 'white', marginTop: 50 }}>PLAYMATE. ON-CHAIN. NOW.</h2>
         </AbsoluteFill>
      </Sequence>
    </AbsoluteFill>
  );
};
