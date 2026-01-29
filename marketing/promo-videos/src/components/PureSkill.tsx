import { AbsoluteFill, Sequence, useCurrentFrame } from 'remotion';
import { ThreeCanvas } from '@remotion/three';
import { useThree } from '@react-three/fiber';
import React, { useRef } from 'react';
import * as THREE from 'three';

const ChessPiece = () => {
    const mesh = useRef<THREE.Mesh>(null);
    const frame = useCurrentFrame();
    
    // Rotate the piece
    if (mesh.current) {
        mesh.current.rotation.y = frame * 0.05;
    }

    return (
        <mesh ref={mesh}>
            <boxGeometry args={[1, 2, 1]} />
            <meshStandardMaterial color="white" />
        </mesh>
    );
};

const Scene = () => {
    return (
        <>
            <ambientLight intensity={1.5} />
            <pointLight position={[10, 10, 10]} />
            <ChessPiece />
        </>
    );
};

export const PureSkill: React.FC = () => {
  return (
    <AbsoluteFill style={{ backgroundColor: 'white' }}>
      <Sequence from={0} durationInFrames={150}>
        <ThreeCanvas width={1080} height={1920}>
            <Scene />
        </ThreeCanvas>
        <AbsoluteFill style={{ justifyContent: 'center', alignItems: 'center' }}>
            <h1 style={{ color: 'black', fontSize: 100, fontWeight: 'bold' }}>0% LUCK.</h1>
        </AbsoluteFill>
      </Sequence>

      <Sequence from={150} durationInFrames={90}>
         <AbsoluteFill style={{ backgroundColor: 'black', justifyContent: 'center', alignItems: 'center' }}>
            <h1 style={{ color: 'white', fontSize: 100, fontWeight: 'bold' }}>100% STRATEGY.</h1>
         </AbsoluteFill>
      </Sequence>

      <Sequence from={240} durationInFrames={150}>
          <AbsoluteFill style={{ backgroundColor: '#eee', justifyContent: 'center', alignItems: 'center' }}>
             <div style={{ width: 800, height: 800, backgroundColor: '#333', display: 'grid', gridTemplateColumns: 'repeat(8, 1fr)' }}>
                 {/* Simulated Board */}
                 {Array.from({ length: 64 }).map((_, i) => (
                     <div key={i} style={{ backgroundColor: (Math.floor(i / 8) + i) % 2 === 0 ? '#fff' : '#000' }} />
                 ))}
             </div>
          </AbsoluteFill>
      </Sequence>
      
      <Sequence from={390}>
          <AbsoluteFill style={{ backgroundColor: 'white', justifyContent: 'center', alignItems: 'center' }}>
             <h1 style={{ color: 'black', fontSize: 80, textAlign: 'center' }}>THE BLOCKCHAIN<br/>DOESN'T BLUFF.</h1>
          </AbsoluteFill>
      </Sequence>
    </AbsoluteFill>
  );
};
