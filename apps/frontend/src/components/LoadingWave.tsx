import React from 'react';
import { Card } from "@/components/ui/card";

export const LoadingWave = () => {
  const dots = [
    { color: "#FFB7B2", delay: "0s" },
    { color: "#B5EAD7", delay: "0.1s" },
    { color: "#E0D890", delay: "0.2s" },
    { color: "#96CED8", delay: "0.3s" },
  ];

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/overlay backdrop-blur-sm p-4">
      <style>
        {`
          @keyframes bounceWave {
            0%, 100% {
              transform: translateY(0);
            }
            50% {
              transform: translateY(-20px);
            }
          }
        `}
      </style>
      <Card className="p-8 w-full max-w-sm flex flex-col items-center justify-center gap-8 bg-card border-border shadow-2xl">
        <div className="flex items-center gap-4 h-12">
          {dots.map((dot, index) => (
            <div
              key={index}
              className="w-5 h-5 rounded-full"
              style={{
                backgroundColor: dot.color,
                animation: "bounceWave 1s ease-in-out infinite",
                animationDelay: dot.delay,
              }}
            />
          ))}
        </div>
        <div className="text-center space-y-2">
          <h3 className="text-xl font-bold tracking-tight">Game Created!</h3>
          <p className="text-muted-foreground text-sm">
            Waiting for an opponent to join...
          </p>
        </div>
      </Card>
    </div>
  );
};
