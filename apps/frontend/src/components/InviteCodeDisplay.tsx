"use client";

import { useState } from "react";

interface InviteCodeDisplayProps {
  inviteCode: string;
  gameId: string;
}

export function InviteCodeDisplay({ inviteCode, gameId }: InviteCodeDisplayProps) {
  const [codeCopied, setCodeCopied] = useState(false);
  const [linkCopied, setLinkCopied] = useState(false);

  const inviteUrl = `${window.location.origin}/join/${inviteCode}`;

  const copyCode = async () => {
    try {
      await navigator.clipboard.writeText(inviteCode);
      setCodeCopied(true);
      setTimeout(() => setCodeCopied(false), 2000);
    } catch (error) {
      console.error("Failed to copy code:", error);
    }
  };

  const copyLink = async () => {
    try {
      await navigator.clipboard.writeText(inviteUrl);
      setLinkCopied(true);
      setTimeout(() => setLinkCopied(false), 2000);
    } catch (error) {
      console.error("Failed to copy link:", error);
    }
  };

  return (
    <div className="bg-gradient-to-br from-purple-50 to-pink-50 rounded-2xl shadow-lg p-6 border-2 border-purple-200">
      <div className="text-center mb-4">
        <h3 className="text-xl font-bold text-gray-800 mb-2">
          🎮 Game Created!
        </h3>
        <p className="text-sm text-gray-600">
          Share this code or link with your friend to join
        </p>
      </div>

      {/* Invite Code Display */}
      <div className="bg-white rounded-xl p-4 mb-4">
        <label className="block text-xs font-semibold text-gray-600 mb-2 uppercase tracking-wide">
          Invite Code
        </label>
        <div className="flex items-center justify-between">
          <div className="text-3xl font-mono font-bold text-purple-600 tracking-wider">
            {inviteCode}
          </div>
          <button
            onClick={copyCode}
            className={`px-4 py-2 rounded-lg font-semibold transition-all transform hover:scale-105 ${
              codeCopied
                ? "bg-green-500 text-white"
                : "bg-purple-600 text-white hover:bg-purple-700"
            }`}
          >
            {codeCopied ? "✓ Copied!" : "Copy Code"}
          </button>
        </div>
      </div>

      {/* Invite Link Display */}
      <div className="bg-white rounded-xl p-4 mb-4">
        <label className="block text-xs font-semibold text-gray-600 mb-2 uppercase tracking-wide">
          Invite Link
        </label>
        <div className="flex items-center gap-2">
          <div className="flex-1 text-sm text-gray-700 font-mono bg-gray-50 px-3 py-2 rounded-lg truncate">
            {inviteUrl}
          </div>
          <button
            onClick={copyLink}
            className={`px-4 py-2 rounded-lg font-semibold whitespace-nowrap transition-all transform hover:scale-105 ${
              linkCopied
                ? "bg-green-500 text-white"
                : "bg-pink-600 text-white hover:bg-pink-700"
            }`}
          >
            {linkCopied ? "✓ Copied!" : "Copy Link"}
          </button>
        </div>
      </div>

      {/* Waiting Status */}
      <div className="bg-yellow-50 border border-yellow-200 rounded-lg p-3 text-center">
        <p className="text-sm text-yellow-800">
          ⏳ Waiting for opponent to join...
        </p>
      </div>
    </div>
  );
}
