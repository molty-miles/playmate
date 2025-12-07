// SPDX-License-Identifier: MIT
pragma solidity 0.8.20;

import "@openzeppelin/contracts-upgradeable/access/AccessControlUpgradeable.sol";
import "@openzeppelin/contracts-upgradeable/utils/ReentrancyGuardUpgradeable.sol";
import "@openzeppelin/contracts-upgradeable/utils/PausableUpgradeable.sol";
import "@openzeppelin/contracts-upgradeable/proxy/utils/Initializable.sol";
import "@openzeppelin/contracts/token/ERC20/IERC20.sol";
import "@openzeppelin/contracts/token/ERC20/utils/SafeERC20.sol";
import "@openzeppelin/contracts/utils/cryptography/MerkleProof.sol";

interface ITournamentVault {
    function depositPrizePool(uint256 amount) external;
    function recordPlayerDeposit(address player, uint256 amount) external;
    function setClaimableAmount(address winner, uint256 amount) external;
    function calculatePlatformFee(uint256 feeBps) external;
    function finalize() external;
    function totalPrizePool() external view returns (uint256);
}

// Shared Structs
struct TournamentParams {
    uint8 tournamentType;
    string name;
    string description;
    uint256 maxPlayers;
    uint8 registrationMode; 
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

struct PrizeDistribution {
    uint256 firstPlaceBps;
    uint256 secondPlaceBps;
    uint256 thirdPlaceBps;
    uint256 fourthPlaceBps;
    uint256 platformFeeBps;
}

/**
 * @title SingleEliminationTournament
 * @notice Production-grade single elimination tournament bracket.
 * @dev H-04 FIX: Migrated to AccessControlUpgradeable for consistency with SwissTournament.
 * 
 * SECURITY FIXES APPLIED:
 * - H-04: Migrated to AccessControlUpgradeable
 * - C-01: Integration with vault.recordPlayerDeposit for emergency refunds
 * - C-03: Fixed prize distribution to use net pool after fees
 * - H-03: Added passcode verification
 * - M-02: Added whitelist enforcement
 * - M-03: Added endTime enforcement
 * - L-01: Validate bracket size is power of 2
 * - L-02: Added indexed parameters to events
 * - L-04: Added DOMAIN_SEPARATOR getter (N/A, no EIP-712)
 */
contract SingleEliminationTournament is 
    Initializable, 
    AccessControlUpgradeable, 
    ReentrancyGuardUpgradeable,
    PausableUpgradeable
{
    using SafeERC20 for IERC20;

    // ============ ROLES (H-04 FIX) ============
    bytes32 public constant GAME_ORACLE_ROLE = keccak256("GAME_ORACLE_ROLE");

    enum TournamentState { Registration, Active, Completed, Cancelled }

    // ============ State Variables ============

    TournamentParams public config;
    TournamentState public state;
    uint256 public tournamentId;
    bytes32 public bracketRoot;

    ITournamentVault public vault;
    IERC20 public paymentToken;

    // Players
    address[] public players;
    mapping(address => bool) public isRegistered;
    mapping(address => bool) public isWhitelisted;
    mapping(address => uint256) public playerSeed;

    // Bracket Logic
    struct Match {
        address playerA;
        address playerB;
        address winner;
        bool completed;
    }

    mapping(uint256 => Match) public matches;
    mapping(uint256 => uint256) public roundOffsets; 
    
    uint256 public totalMatches;
    mapping(address => uint256) public playerToMatchIndex;

    // Results
    address[] public winners; // [1st, 2nd]

    // Game Integration
    mapping(bytes32 => uint256) public gameIdToMatchIndex;
    mapping(bytes32 => bool) public gameIdUsed;

    // ============ Events (L-02 FIX: Indexed) ============

    event PlayerRegistered(address indexed player, uint256 timestamp);
    event TournamentStarted(uint256 indexed tournamentId, uint256 timestamp);
    event MatchCreated(uint256 indexed matchIndex, address indexed playerA, address indexed playerB);
    event MatchCompleted(uint256 indexed matchIndex, address indexed winner, address loser);
    event TournamentCompleted(uint256 indexed tournamentId, address[] winners, uint256 totalPrizePool);
    event AdminIntervention(uint256 indexed matchIndex, address winner, string reason);
    event GameIdRegistered(bytes32 indexed gameId, uint256 indexed matchIndex, address registrant);

    // ============ Errors ============
    
    error InvalidState(TournamentState required, TournamentState current);
    error TournamentFull();
    error AlreadyRegistered();
    error NotWhitelisted();
    error InvalidPasscode();
    error TournamentEnded();
    error NotEnoughPlayers();
    error Unauthorized();
    error InvalidBracketSize();
    error MatchAlreadyCompleted();
    error InvalidWinner();
    error NotInMatch();
    error GameIdAlreadyUsed();
    error InvalidMerkleProof();
    error NoBracketRoot();

    // ============ Modifiers ============

    modifier onlyState(TournamentState requiredState) {
        if (state != requiredState) revert InvalidState(requiredState, state);
        _;
    }

    modifier onlyHostOrAdmin() {
        if (msg.sender != config.host && !hasRole(DEFAULT_ADMIN_ROLE, msg.sender)) {
            revert Unauthorized();
        }
        _;
    }
    
    modifier notEnded() {
        if (config.endTime > 0 && block.timestamp > config.endTime) revert TournamentEnded();
        _;
    }

    // M-01: Disable Initializers
    /// @custom:oz-upgrades-unsafe-allow constructor
    constructor() {
        _disableInitializers();
    }

    // ============ Initialization ============

    function initialize(
        uint256 _tournamentId,
        TournamentParams calldata _config,
        address _vault,
        address _paymentToken
    ) external initializer {
        __AccessControl_init();
        __ReentrancyGuard_init();
        __Pausable_init();

        tournamentId = _tournamentId;
        config = _config;
        vault = ITournamentVault(_vault);
        paymentToken = IERC20(_paymentToken);

        // H-04 FIX: Setup roles
        _grantRole(DEFAULT_ADMIN_ROLE, msg.sender);
        _grantRole(DEFAULT_ADMIN_ROLE, _config.host);
        
        if (_config.gameAddress != address(0)) {
            _grantRole(GAME_ORACLE_ROLE, _config.gameAddress);
        } else {
            _grantRole(GAME_ORACLE_ROLE, _config.host);
        }

        // Load Whitelist
        for (uint256 i = 0; i < _config.whitelist.length; i++) {
            isWhitelisted[_config.whitelist[i]] = true;
        }

        // Load Seeds
        for (uint256 i = 0; i < _config.seedList.length; i++) {
            playerSeed[_config.seedList[i]] = i + 1;
        }

        state = TournamentState.Registration;
    }

    // ============ REGISTRATION ============

    /**
     * @notice Register with passcode
     */
    function register(bytes32 passcode) external payable nonReentrant onlyState(TournamentState.Registration) notEnded {
        if (players.length >= config.maxPlayers) revert TournamentFull();
        if (isRegistered[msg.sender]) revert AlreadyRegistered();

        // M-02 FIX: Whitelist check
        if (config.whitelist.length > 0 && !isWhitelisted[msg.sender]) {
            revert NotWhitelisted();
        }
        
        // H-03 FIX: Passcode verification
        if (config.passcodeHash != bytes32(0)) {
            if (keccak256(abi.encodePacked(passcode)) != config.passcodeHash) {
                revert InvalidPasscode();
            }
        }

        if (config.registrationMode == 1) {
            paymentToken.safeTransferFrom(msg.sender, address(vault), config.entryFee);
            vault.recordPlayerDeposit(msg.sender, config.entryFee);
        }

        players.push(msg.sender);
        isRegistered[msg.sender] = true;

        emit PlayerRegistered(msg.sender, block.timestamp);

        if (config.autoStart && players.length == config.maxPlayers) {
            _startTournament(bytes32(0));
        }
    }
    
    /**
     * @notice Legacy registration without passcode
     */
    function register() external payable nonReentrant onlyState(TournamentState.Registration) notEnded {
        if (players.length >= config.maxPlayers) revert TournamentFull();
        if (isRegistered[msg.sender]) revert AlreadyRegistered();

        if (config.whitelist.length > 0 && !isWhitelisted[msg.sender]) {
            revert NotWhitelisted();
        }
        
        if (config.passcodeHash != bytes32(0)) {
            revert InvalidPasscode();
        }

        if (config.registrationMode == 1) {
            paymentToken.safeTransferFrom(msg.sender, address(vault), config.entryFee);
            vault.recordPlayerDeposit(msg.sender, config.entryFee);
        }

        players.push(msg.sender);
        isRegistered[msg.sender] = true;

        emit PlayerRegistered(msg.sender, block.timestamp);

        if (config.autoStart && players.length == config.maxPlayers) {
            _startTournament(bytes32(0));
        }
    }

    // ============ TOURNAMENT FLOW ============

    function startTournament() external onlyState(TournamentState.Registration) onlyHostOrAdmin {
        if (players.length < config.minPlayers) revert NotEnoughPlayers();
        _startTournament(bytes32(0));
    }

    function startTournament(bytes32 _bracketRoot) external onlyState(TournamentState.Registration) onlyHostOrAdmin {
        if (players.length < config.minPlayers) revert NotEnoughPlayers();
        _startTournament(_bracketRoot);
    }

    function _startTournament(bytes32 _bracketRoot) internal {
        state = TournamentState.Active;
        bracketRoot = _bracketRoot;
        _initializeBracket();
        emit TournamentStarted(tournamentId, block.timestamp);
    }

    /**
     * @notice L-01 FIX: Validate bracket size is power of 2
     */
    function _initializeBracket() internal {
        if (config.bracketSize < players.length) revert InvalidBracketSize();
        
        // L-01 FIX: Validate power of 2
        if (config.bracketSize == 0 || (config.bracketSize & (config.bracketSize - 1)) != 0) {
            revert InvalidBracketSize();
        }

        address[] memory seededPlayers = _seedPlayers();
        uint256 bracketSize = config.bracketSize;
        
        // Calculate Round Offsets
        uint256 currentSize = bracketSize / 2;
        uint256 offset = 0;
        uint256 round = 1;
        
        while(currentSize > 0) {
            roundOffsets[round] = offset;
            offset += currentSize;
            currentSize /= 2;
            round++;
        }
        totalMatches = offset;

        if (bracketRoot != bytes32(0)) {
            return;
        }

        // Populate Round 1
        uint256 firstRoundSize = bracketSize / 2;
        
        unchecked {
            for(uint256 i = 0; i < firstRoundSize; i++) {
                address pA = (i * 2 < seededPlayers.length) ? seededPlayers[i * 2] : address(0);
                address pB = (i * 2 + 1 < seededPlayers.length) ? seededPlayers[i * 2 + 1] : address(0);

                matches[i] = Match({
                    playerA: pA,
                    playerB: pB,
                    winner: address(0),
                    completed: false
                });

                if (pA != address(0)) playerToMatchIndex[pA] = i;
                if (pB != address(0)) playerToMatchIndex[pB] = i;

                emit MatchCreated(i, pA, pB);

                // Handle Byes
                bool pABye = (pA == address(0));
                bool pBBye = (pB == address(0));

                if (pABye && !pBBye) {
                    _completeMatch(i, pB); 
                } else if (!pABye && pBBye) {
                    _completeMatch(i, pA);
                }
            }
        }
    }

    // ============ Game ID Registration ============
    
    function registerGameId(uint256 matchIndex, bytes32 gameId) external {
        Match storage m = matches[matchIndex];
        if (msg.sender != m.playerA && msg.sender != m.playerB) revert NotInMatch();
        if (gameIdUsed[gameId]) revert GameIdAlreadyUsed();
        
        gameIdToMatchIndex[gameId] = matchIndex;
        gameIdUsed[gameId] = true;
        
        emit GameIdRegistered(gameId, matchIndex, msg.sender);
    }

    // ============ MATCH RESOLUTION ============

    function reportMatchResult(bytes32 gameId, address winner) external {
        if (!hasRole(GAME_ORACLE_ROLE, msg.sender)) revert Unauthorized();
        uint256 matchIndex = gameIdToMatchIndex[gameId];
        _completeMatch(matchIndex, winner);
    }

    function adminForceWin(uint256 matchIndex, address winner) external onlyHostOrAdmin {
        emit AdminIntervention(matchIndex, winner, "Admin Force Win");
        _completeMatch(matchIndex, winner);
    }

    function _completeMatch(uint256 matchIndex, address winner) internal {
        Match storage m = matches[matchIndex];
        if (m.completed) revert MatchAlreadyCompleted();
        if (winner != m.playerA && winner != m.playerB) revert InvalidWinner();

        m.winner = winner;
        m.completed = true;

        address loser = (winner == m.playerA) ? m.playerB : m.playerA;
        emit MatchCompleted(matchIndex, winner, loser);

        _advanceWinner(matchIndex, winner);
    }

    function _advanceWinner(uint256 matchIndex, address winner) internal {
        if (matchIndex == totalMatches - 1) {
            _finalizeTournament(winner);
            return;
        }

        uint256 nextIndex = _getNextMatchIndex(matchIndex);
        Match storage nextMatch = matches[nextIndex];

        if (nextMatch.playerA == address(0) && nextMatch.playerB == address(0)) {
            nextMatch.playerA = winner;
        } else if (nextMatch.playerA == address(0)) {
            nextMatch.playerA = winner;
        } else {
            nextMatch.playerB = winner;
        }

        playerToMatchIndex[winner] = nextIndex;

        if (nextMatch.playerA != address(0) && nextMatch.playerB != address(0)) {
            emit MatchCreated(nextIndex, nextMatch.playerA, nextMatch.playerB);
        }
    }

    function _getNextMatchIndex(uint256 currentMatchIndex) internal view returns (uint256) {
        uint256 round = 1;
        while (roundOffsets[round + 1] <= currentMatchIndex && roundOffsets[round + 1] != 0) {
            round++;
        }

        uint256 roundStart = roundOffsets[round];
        uint256 indexInRound = currentMatchIndex - roundStart;
        
        uint256 nextRoundStart = roundOffsets[round + 1];
        
        return nextRoundStart + (indexInRound / 2);
    }

    // ============ C-03 FIX: COMPLETION & PRIZES ============

    function _finalizeTournament(address winner) internal {
        state = TournamentState.Completed;

        uint256 finalMatchIdx = totalMatches - 1;
        Match storage finalMatch = matches[finalMatchIdx];
        address runnerUp = (finalMatch.winner == finalMatch.playerA) ? finalMatch.playerB : finalMatch.playerA;

        winners.push(winner);
        winners.push(runnerUp);

        _distributePrizes(winner, runnerUp);
    }

    /**
     * @notice C-03 FIX: Distribute prizes from NET pool after fee deduction
     */
    function _distributePrizes(address winner, address runnerUp) internal {
        uint256 totalPool = vault.totalPrizePool();
        
        if (totalPool == 0) {
            emit TournamentCompleted(tournamentId, winners, 0);
            vault.finalize();
            return;
        }

        // 1. Calculate Platform Fee
        uint256 feeAmount = 0;
        if (config.prizes.platformFeeBps > 0) {
            feeAmount = (totalPool * config.prizes.platformFeeBps) / 10000;
            vault.calculatePlatformFee(config.prizes.platformFeeBps);
        }

        // 2. C-03 FIX: Calculate NET pool after fees
        uint256 netPool = totalPool - feeAmount;

        // 3. Distribute from NET pool
        if (config.prizes.firstPlaceBps > 0) {
            uint256 winAmount = (netPool * config.prizes.firstPlaceBps) / 10000;
            if (winAmount > 0) {
                vault.setClaimableAmount(winner, winAmount);
            }
        }

        if (config.prizes.secondPlaceBps > 0 && runnerUp != address(0)) {
            uint256 runnerUpAmount = (netPool * config.prizes.secondPlaceBps) / 10000;
            if (runnerUpAmount > 0) {
                vault.setClaimableAmount(runnerUp, runnerUpAmount);
            }
        }
        
        // 4. Finalize vault
        vault.finalize();

        emit TournamentCompleted(tournamentId, winners, totalPool);
    }

    // ============ HELPERS ============

    function _seedPlayers() internal view returns (address[] memory) {
        address[] memory seeded = new address[](config.bracketSize);
        for (uint256 i = 0; i < players.length; i++) {
            seeded[i] = players[i];
        }
        return seeded;
    }

    function setGameId(uint256 matchIndex, bytes32 gameId) external {
        Match storage m = matches[matchIndex];
        if (msg.sender != m.playerA && msg.sender != m.playerB) revert NotInMatch();
        if (gameIdUsed[gameId]) revert GameIdAlreadyUsed();
        gameIdToMatchIndex[gameId] = matchIndex;
        gameIdUsed[gameId] = true;
    }

    function verifyMatch(
        uint256 matchIndex, 
        address playerA, 
        address playerB, 
        bytes32[] calldata proof
    ) public {
        if (matches[matchIndex].playerA != address(0) || 
            matches[matchIndex].playerB != address(0) || 
            matches[matchIndex].completed) {
            return;
        }

        if (bracketRoot == bytes32(0)) revert NoBracketRoot();

        bytes32 leaf = keccak256(abi.encodePacked(matchIndex, playerA, playerB));
        if (!MerkleProof.verify(proof, bracketRoot, leaf)) revert InvalidMerkleProof();

        matches[matchIndex] = Match({
            playerA: playerA,
            playerB: playerB,
            winner: address(0),
            completed: false
        });

        if (playerA != address(0)) playerToMatchIndex[playerA] = matchIndex;
        if (playerB != address(0)) playerToMatchIndex[playerB] = matchIndex;

        emit MatchCreated(matchIndex, playerA, playerB);

        bool pABye = (playerA == address(0));
        bool pBBye = (playerB == address(0));

        if (pABye && !pBBye) {
            _completeMatch(matchIndex, playerB); 
        } else if (!pABye && pBBye) {
            _completeMatch(matchIndex, playerA);
        }
    }

    function setGameIdWithProof(
        uint256 matchIndex, 
        bytes32 gameId, 
        address playerA, 
        address playerB, 
        bytes32[] calldata proof
    ) external {
        if (bracketRoot != bytes32(0)) {
            verifyMatch(matchIndex, playerA, playerB, proof);
        }
        
        if (msg.sender != matches[matchIndex].playerA && msg.sender != matches[matchIndex].playerB) {
            revert NotInMatch();
        }
        if (gameIdUsed[gameId]) revert GameIdAlreadyUsed();
        gameIdToMatchIndex[gameId] = matchIndex;
        gameIdUsed[gameId] = true;
    }
    
    // ============ View Functions ============
    
    function getPlayerCount() external view returns (uint256) {
        return players.length;
    }
    
    function getMatchCount() external view returns (uint256) {
        return totalMatches;
    }
    
    function getTournamentInfo() external view returns (
        string memory name,
        TournamentState tournamentState,
        uint256 registeredCount,
        uint256 bracketSize,
        address vaultAddress
    ) {
        return (
            config.name,
            state,
            players.length,
            config.bracketSize,
            address(vault)
        );
    }
}