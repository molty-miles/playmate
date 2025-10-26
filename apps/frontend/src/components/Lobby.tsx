"use client";

import { useState } from "react";
import { RuleType } from "@skillpot/shared-types";

interface LobbyProps {
  onGameCreated: (gameId: string) => void;
  onGameJoined: (gameId: string) => void;
}

export function Lobby({ onGameCreated, onGameJoined }: LobbyProps) {
  const [ruleType, setRuleType] = useState<RuleType>(RuleType.AMERICAN);
  const [stake, setStake] = useState("10");
  const [matchmakingType, setMatchmakingType] = useState<"auto" | "invite">("auto");
  const [inviteCode, setInviteCode] = useState("");

  const handleCreateGame = async () => {
    try {
      // TODO: Implement game creation via Socket.IO
      console.log("Creating game:", { ruleType, stake, matchmakingType });
      // Mock game ID for now
      onGameCreated("mock-game-id");
    } catch (error) {
      console.error("Error creating game:", error);
    }
  };

  const handleJoinWithCode = async () => {
    try {
      // TODO: Implement join via invite code
      console.log("Joining with code:", inviteCode);
      onGameJoined("mock-game-id");
    } catch (error) {
      console.error("Error joining game:", error);
    }
  };

  return (
    <div className="max-w-4xl mx-auto space-y-6">
      {/* Create Game Section */}
      <div className="bg-white rounded-2xl shadow-xl p-6">
        <h2 className="text-2xl font-bold mb-6 text-gray-800">Create Game</h2>

        <div className="space-y-4">
          {/* Rule Type Selection */}
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-2">
              Rule Variant
            </label>
            <select
              value={ruleType}
              onChange={(e) => setRuleType(e.target.value as RuleType)}
              className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-primary-500 focus:border-transparent"
            >
              <option value={RuleType.AMERICAN}>American Checkers</option>
              <option value={RuleType.INTERNATIONAL}>International Draughts</option>
              <option value={RuleType.FRENCH}>French Checkers</option>
              <option value={RuleType.BRAZILIAN}>Brazilian Checkers</option>
              <option value={RuleType.TURKISH}>Turkish Checkers</option>
              <option value={RuleType.RUSSIAN}>Russian Checkers</option>
            </select>
          </div>

          {/* Stake Amount */}
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-2">
              Stake Amount (USDC)
            </label>
            <input
              type="number"
              value={stake}
              onChange={(e) => setStake(e.target.value)}
              min="1"
              step="1"
              className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-primary-500 focus:border-transparent"
              placeholder="10"
            />
          </div>

          {/* Matchmaking Type */}
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-2">
              Matchmaking Type
            </label>
            <div className="flex space-x-4">
              <button
                onClick={() => setMatchmakingType("auto")}
                className={`flex-1 py-2 px-4 rounded-lg font-medium transition-colors ${
                  matchmakingType === "auto"
                    ? "bg-primary-600 text-white"
                    : "bg-gray-200 text-gray-700 hover:bg-gray-300"
                }`}
              >
                Auto-Match
              </button>
              <button
                onClick={() => setMatchmakingType("invite")}
                className={`flex-1 py-2 px-4 rounded-lg font-medium transition-colors ${
                  matchmakingType === "invite"
                    ? "bg-primary-600 text-white"
                    : "bg-gray-200 text-gray-700 hover:bg-gray-300"
                }`}
              >
                Invite Friend
              </button>
            </div>
          </div>

          <button
            onClick={handleCreateGame}
            className="w-full bg-primary-600 hover:bg-primary-700 text-white font-semibold py-3 px-6 rounded-lg transition-colors"
          >
            Create Game & Stake {stake} USDC
          </button>
        </div>
      </div>

      {/* Join with Invite Code */}
      <div className="bg-white rounded-2xl shadow-xl p-6">
        <h2 className="text-2xl font-bold mb-6 text-gray-800">
          Join with Invite Code
        </h2>

        <div className="space-y-4">
          <input
            type="text"
            value={inviteCode}
            onChange={(e) => setInviteCode(e.target.value.toUpperCase())}
            placeholder="Enter 8-character code"
            maxLength={8}
            className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-primary-500 focus:border-transparent uppercase"
          />

          <button
            onClick={handleJoinWithCode}
            disabled={inviteCode.length !== 8}
            className="w-full bg-green-600 hover:bg-green-700 text-white font-semibold py-3 px-6 rounded-lg transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
          >
            Join Game
          </button>
        </div>
      </div>
    </div>
  );
}
