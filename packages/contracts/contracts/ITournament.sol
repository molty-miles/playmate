// SPDX-License-Identifier: MIT
pragma solidity 0.8.20;

// ============ SHARED STRUCTS ============

struct PrizeDistribution {
    uint256 firstPlaceBps;    // 6000 = 60%
    uint256 secondPlaceBps;   // 2000 = 20%
    uint256 thirdPlaceBps;    // 1000 = 10%
    uint256 fourthPlaceBps;   // 0 = 0%
    uint256 platformFeeBps;   // 1000 = 10%
}

struct TournamentParams {
    uint8 tournamentType;     // 0 = Swiss, 1 = SingleElimination
    string name;
    string description;
    uint256 maxPlayers;
    uint8 registrationMode;   // 0 = Free, 1 = Paid
    uint256 entryFee;
    uint256 startTime;
    uint256 endTime;
    address host;
    address gameAddress;
    uint8 seedingMode;
    address[] whitelist;
    bytes32 passcodeHash;
    PrizeDistribution prizes;
    bool autoStart;
    uint256 minPlayers;
    address[] seedList;
    uint256 bracketSize;
}

// ============ INTERFACES ============

/**
 * @title ITournamentFactory
 * @notice Interface for the tournament factory
 */
interface ITournamentFactory {
    event TournamentCreated(
        uint256 indexed tournamentId,
        address indexed tournamentAddress,
        address indexed vaultAddress,
        uint8 tournamentType,
        address creator
    );

    function createTournament(
        TournamentParams calldata params,
        uint256 initialPrizePool
    ) external payable returns (uint256);

    function getTournamentAddress(uint256 tournamentId) external view returns (address);
    function getVaultAddress(uint256 tournamentId) external view returns (address);
    function isTournament(address addr) external view returns (bool);
    function tournamentCount() external view returns (uint256);
    function getMaxPlatformFeeBps() external pure returns (uint256);
}

/**
 * @title ITournament
 * @notice Interface for tournament contracts (Swiss & SingleElimination)
 */
interface ITournament {
    enum TournamentState { Registration, Active, Completed, Cancelled }

    // ============ Events ============
    
    event PlayerRegistered(address indexed player, uint256 timestamp);
    event TournamentStarted(uint256 indexed tournamentId, uint256 timestamp);
    event MatchRecorded(uint256 indexed matchIndex, address indexed playerA, address indexed playerB, uint8 result);
    event TournamentCompleted(uint256 indexed tournamentId, address[] winners, uint256 totalPrizeDistributed);
    event GameIdRegistered(bytes32 indexed gameId, uint256 indexed matchIndex, address registrant);

    // ============ Initialization ============
    
    function initialize(
        uint256 _tournamentId,
        TournamentParams calldata _params,
        address _vault,
        address _paymentToken
    ) external;

    // ============ Registration ============
    
    function registerPlayer(bytes32 passcode) external;
    function registerPlayer() external;

    // ============ Game Integration ============
    
    function registerGameId(uint256 matchIndex, bytes32 gameId) external;
    function reportMatchResult(bytes32 gameId, address winner) external;

    // ============ View Functions ============
    
    function state() external view returns (TournamentState);
    function tournamentId() external view returns (uint256);
    function getPlayerCount() external view returns (uint256);
    function getMatchCount() external view returns (uint256);
    function getNonce(address signer) external view returns (uint256);
    function DOMAIN_SEPARATOR() external view returns (bytes32);
    
    function getTournamentInfo() external view returns (
        string memory name,
        TournamentState tournamentState,
        uint256 registeredCount,
        uint256 roundOrBracketSize,
        address vaultAddress
    );
}

/**
 * @title ITournamentVault
 * @notice Interface for the tournament vault (escrow)
 */
interface ITournamentVault {
    event VaultInitialized(address paymentToken, address factory, uint256 createdAt);
    event PrizePoolDeposited(address indexed depositor, uint256 amount);
    event PlayerDeposited(address indexed player, uint256 amount);
    event PrizeReleased(address indexed winner, uint256 amount);
    event PlatformFeeCalculated(uint256 baseAmount, uint256 feeAmount);
    event PlatformFeeClaimed(address indexed recipient, uint256 amount);
    event EmergencyRefund(address indexed player, uint256 amount);
    event TournamentFinalized(uint256 timestamp);

    // ============ Initialization ============
    
    function initialize(address _paymentToken, address _factory) external;
    function setTournament(address _tournament) external;

    // ============ Deposits ============
    
    function depositPrizePool(uint256 amount) external;
    function recordPlayerDeposit(address player, uint256 amount) external;

    // ============ Prizes ============
    
    function setClaimableAmount(address winner, uint256 amount) external;
    function calculatePlatformFee(uint256 feeBps) external;
    function finalize() external;
    function claimPlatformFee(address recipient) external;
    function claimPrize() external;

    // ============ Emergency ============
    
    function emergencyRefund() external;
    function canEmergencyRefund(address player) external view returns (bool);
    function timeUntilEmergencyRefund() external view returns (uint256);

    // ============ View Functions ============
    
    function totalPrizePool() external view returns (uint256);
    function claimableAmount(address winner) external view returns (uint256);
    function playerDeposit(address player) external view returns (uint256);
    function isFinalized() external view returns (bool);
    function createdAt() external view returns (uint256);
}

/**
 * @title ITournamentGame
 * @notice Interface for the tournament game contract
 */
interface ITournamentGame {
    event GameResultReported(
        bytes32 indexed gameId, 
        address indexed tournament,
        uint256 indexed matchIndex,
        address winner
    );

    function reportResult(
        bytes32 _gameId,
        address _tournament,
        uint256 _matchIndex,
        address _winner,
        uint256 _nonce,
        uint256 _deadline,
        bytes calldata _signature
    ) external;

    function reportResultLegacy(
        bytes32 _gameId,
        address _tournament,
        address _winner,
        uint256 _deadline,
        bytes calldata _signature
    ) external;

    function DOMAIN_SEPARATOR() external view returns (bytes32);
    function getNonce(address signer) external view returns (uint256);
    function isGameCompleted(bytes32 gameId) external view returns (bool);
}