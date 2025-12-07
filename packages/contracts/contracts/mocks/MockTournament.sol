// SPDX-License-Identifier: MIT
pragma solidity 0.8.20;

contract MockTournament {
    event MatchResultReported(bytes32 gameId, address winner);

    function reportMatchResult(bytes32 gameId, address winner) external {
        emit MatchResultReported(gameId, winner);
    }
}
