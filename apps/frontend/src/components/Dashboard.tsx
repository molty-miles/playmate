"use client";

import { useAccount } from "wagmi";

export function Dashboard() {
  const { address } = useAccount();

  // TODO: Fetch real data from API
  const stats = {
    total_games: 0,
    total_wins: 0,
    total_losses: 0,
    total_earned: "0",
    win_rate: 0,
  };

  const recentGames = [];

  return (
    <div className="max-w-6xl mx-auto space-y-6">
      {/* Stats Overview */}
      <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
        <div className="bg-white rounded-xl shadow-md p-6">
          <p className="text-sm text-gray-600 mb-1">Total Games</p>
          <p className="text-3xl font-bold text-gray-800">{stats.total_games}</p>
        </div>

        <div className="bg-white rounded-xl shadow-md p-6">
          <p className="text-sm text-gray-600 mb-1">Total Wins</p>
          <p className="text-3xl font-bold text-green-600">{stats.total_wins}</p>
        </div>

        <div className="bg-white rounded-xl shadow-md p-6">
          <p className="text-sm text-gray-600 mb-1">Win Rate</p>
          <p className="text-3xl font-bold text-primary-600">
            {stats.win_rate.toFixed(1)}%
          </p>
        </div>

        <div className="bg-white rounded-xl shadow-md p-6">
          <p className="text-sm text-gray-600 mb-1">Total Earned</p>
          <p className="text-3xl font-bold text-gray-800">
            {stats.total_earned} <span className="text-lg">USDC</span>
          </p>
        </div>
      </div>

      {/* Wallet Info */}
      <div className="bg-white rounded-xl shadow-md p-6">
        <h2 className="text-xl font-bold text-gray-800 mb-4">Wallet</h2>
        <div className="space-y-2">
          <div className="flex justify-between items-center">
            <span className="text-gray-600">Address:</span>
            <span className="font-mono text-sm">
              {address?.slice(0, 10)}...{address?.slice(-8)}
            </span>
          </div>
          <div className="flex justify-between items-center">
            <span className="text-gray-600">USDC Balance:</span>
            <span className="font-semibold">0.00 USDC</span>
          </div>
        </div>
      </div>

      {/* Recent Games */}
      <div className="bg-white rounded-xl shadow-md p-6">
        <h2 className="text-xl font-bold text-gray-800 mb-4">Recent Games</h2>

        {recentGames.length === 0 ? (
          <div className="text-center py-12">
            <p className="text-gray-500">No games played yet</p>
            <p className="text-sm text-gray-400 mt-2">
              Start your first game from the Lobby!
            </p>
          </div>
        ) : (
          <div className="space-y-4">
            {/* Game history will go here */}
          </div>
        )}
      </div>
    </div>
  );
}
