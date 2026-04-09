import React from 'react';

export const LoadingWave = () => {
  const squares = [
    { bg: "bg-neo-black", delay: "0s" },
    { bg: "bg-[var(--brown-primary)]", delay: "0.1s" },
    { bg: "bg-neo-black", delay: "0.2s" },
    { bg: "bg-[var(--brown-primary)]", delay: "0.3s" },
  ];

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-neo-black/60 p-4">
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
      <div className="border-2 border-neo-black bg-neo-white p-8 shadow-neo w-full max-w-sm flex flex-col items-center justify-center gap-8 font-mono">
        <div className="flex items-center gap-3 h-12">
          {squares.map((sq, index) => (
            <div
              key={index}
              className={`w-5 h-5 ${sq.bg}`}
              style={{
                animation: "bounceWave 1s ease-in-out infinite",
                animationDelay: sq.delay,
              }}
            />
          ))}
        </div>
        <div className="text-center space-y-2">
          <h3 className="text-xl font-bold uppercase tracking-wider text-neo-black">Game Created!</h3>
          <p className="text-sm text-neo-black/60 normal-case">
            Waiting for an opponent to join...
          </p>
        </div>
      </div>
    </div>
  );
};
