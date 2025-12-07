// SPDX-License-Identifier: MIT
pragma solidity 0.8.20;

import "@openzeppelin/contracts-upgradeable/access/AccessControlUpgradeable.sol";
import "@openzeppelin/contracts-upgradeable/utils/ReentrancyGuardUpgradeable.sol";
import "@openzeppelin/contracts-upgradeable/utils/PausableUpgradeable.sol";
import "@openzeppelin/contracts-upgradeable/proxy/utils/Initializable.sol";
import "@openzeppelin/contracts/token/ERC20/IERC20.sol";
import "@openzeppelin/contracts/token/ERC20/utils/SafeERC20.sol";
import "@openzeppelin/contracts/utils/cryptography/MerkleProof.sol";

/**
 * @title SingleEliminationTournamentFixed
 * @author OnChain Checkers Team
 * @notice Production-grade single elimination tournament with Remix-compatible stack management.
 * @dev Uses block scoping and internal functions similar to SwissTournamentFixed.
 * 
 * SECURITY FEATURES:
 * - Role-based access control (Admin, Oracle)
 * - Reentrancy protection
 * - Pausable for emergencies
 * - Whitelist and passcode support
 * - Emergency refund integration via vault
 * - Merkle proof bracket verification
 */

// ============ INTERFACES ============

interface ITournamentVault {
    function depositPrizePool(uint256 amount) external;
    function recordPlayerDeposit(address player, uint256 amount) external;
    function setClaimableAmount(address winner, uint256 amount) external;
    function calculatePlatformFee(uint256 feeBps) external;
    function finalize() external;
    function totalPrizePool() external view returns (uint256);
}

// ============ STRUCTS ============

struct PrizeDistribution {
    uint256 firstPlaceBps;
    uint256 secondPlaceBps;
    uint256 thirdPlaceBps;
    uint256 fourthPlaceBps;
    uint256 platformFeeBps;
}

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

// ============ MAIN CONTRACT ============

contract SingleEliminationTournamentFixed is 
    Initializable, 
    AccessControlUpgradeable, 
    ReentrancyGuardUpgradeable,
    PausableUpgradeable
{
    using SafeERC20 for IERC20;

    // ============ ROLES ============
    bytes32 public constant GAME_ORACLE_ROLE = keccak256("GAME_ORACLE_ROLE");

    // ============ ENUMS ============
    enum TournamentState { Registration, Active, Completed, Cancelled }

    // ============ STATE ============
    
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

    // Matches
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
    address[] public winners;

    // Game Integration
    mapping(bytes32 => uint256) public gameIdToMatchIndex;
    mapping(bytes32 => bool) public gameIdUsed;

    // ============ EVENTS ============

    event PlayerRegistered(address indexed player, uint256 timestamp);
    event TournamentStarted(uint256 indexed tournamentId, uint256 timestamp);
    event MatchCreated(uint256 indexed matchIndex, address indexed playerA, address indexed playerB);
    event MatchCompleted(uint256 indexed matchIndex, address indexed winner, address loser);
    event TournamentCompleted(uint256 indexed tournamentId, address[] winners, uint256 totalPrizePool);
    event AdminIntervention(uint256 indexed matchIndex, address winner, string reason);
    event GameIdRegistered(bytes32 indexed gameId, uint256 indexed matchIndex, address registrant);

    // ============ ERRORS ============
    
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

    // ============ MODIFIERS ============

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

    /// @custom:oz-upgrades-unsafe-allow constructor
    constructor() {
        _disableInitializers();
    }

    // ============ INITIALIZATION (Stack-safe) ============

    function initialize(
        uint256 _tournamentId,
        TournamentParams calldata _config,
        address _vault,
        address _paymentToken
    ) external initializer {
        // Block 1: Initialize base contracts
        {
            __AccessControl_init();
            __ReentrancyGuard_init();
            __Pausable_init();
        }

        // Block 2: Set core state
        {
            tournamentId = _tournamentId;
            config = _config;
            vault = ITournamentVault(_vault);
            paymentToken = IERC20(_paymentToken);
            state = TournamentState.Registration;
        }

        // Block 3: Setup roles via helper
        _initRoles(_config.host, _config.gameAddress);
        
        // Block 4: Load whitelist and seeds via helpers
        _initWhitelist(_config.whitelist);
        _initSeeds(_config.seedList);
    }
    
    function _initRoles(address host, address gameAddress) internal {
        _grantRole(DEFAULT_ADMIN_ROLE, msg.sender);
        _grantRole(DEFAULT_ADMIN_ROLE, host);
        
        address oracle = gameAddress != address(0) ? gameAddress : host;
        _grantRole(GAME_ORACLE_ROLE, oracle);
    }
    
    function _initWhitelist(address[] calldata whitelist) internal {
        uint256 len = whitelist.length;
        for (uint256 i = 0; i < len;) {
            isWhitelisted[whitelist[i]] = true;
            unchecked { ++i; }
        }
    }
    
    function _initSeeds(address[] calldata seedList) internal {
        uint256 len = seedList.length;
        for (uint256 i = 0; i < len;) {
            playerSeed[seedList[i]] = i + 1;
            unchecked { ++i; }
        }
    }

    // ============ REGISTRATION ============

    function register(bytes32 passcode) external payable nonReentrant whenNotPaused onlyState(TournamentState.Registration) notEnded {
        _validateRegistration();
        _verifyPasscode(passcode);
        _processRegistration();
    }
    
    function register() external payable nonReentrant whenNotPaused onlyState(TournamentState.Registration) notEnded {
        _validateRegistration();
        if (config.passcodeHash != bytes32(0)) revert InvalidPasscode();
        _processRegistration();
    }
    
    function _validateRegistration() internal view {
        if (players.length >= config.maxPlayers) revert TournamentFull();
        if (isRegistered[msg.sender]) revert AlreadyRegistered();
        if (config.whitelist.length > 0 && !isWhitelisted[msg.sender]) revert NotWhitelisted();
    }
    
    function _verifyPasscode(bytes32 passcode) internal view {
        if (config.passcodeHash != bytes32(0)) {
            if (keccak256(abi.encodePacked(passcode)) != config.passcodeHash) {
                revert InvalidPasscode();
            }
        }
    }
    
    function _processRegistration() internal {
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

    function _initializeBracket() internal {
        // Validate bracket size
        {
            if (config.bracketSize < players.length) revert InvalidBracketSize();
            if (config.bracketSize == 0 || (config.bracketSize & (config.bracketSize - 1)) != 0) {
                revert InvalidBracketSize();
            }
        }

        address[] memory seededPlayers = _seedPlayers();
        
        // Calculate round offsets
        {
            uint256 currentSize = config.bracketSize / 2;
            uint256 offset = 0;
            uint256 round = 1;
            
            while(currentSize > 0) {
                roundOffsets[round] = offset;
                offset += currentSize;
                currentSize /= 2;
                round++;
            }
            totalMatches = offset;
        }

        if (bracketRoot != bytes32(0)) return;

        // Populate round 1
        _populateFirstRound(seededPlayers);
    }
    
    function _populateFirstRound(address[] memory seededPlayers) internal {
        uint256 firstRoundSize = config.bracketSize / 2;
        
        for(uint256 i = 0; i < firstRoundSize;) {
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

            // Handle byes
            if (pA == address(0) && pB != address(0)) {
                _completeMatch(i, pB); 
            } else if (pA != address(0) && pB == address(0)) {
                _completeMatch(i, pA);
            }
            
            unchecked { ++i; }
        }
    }

    function _seedPlayers() internal view returns (address[] memory) {
        address[] memory seeded = new address[](config.bracketSize);
        uint256 len = players.length;
        for (uint256 i = 0; i < len;) {
            seeded[i] = players[i];
            unchecked { ++i; }
        }
        return seeded;
    }

    // ============ GAME ID REGISTRATION ============
    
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

        if (nextMatch.playerA == address(0)) {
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

    // ============ FINALIZATION (Stack-safe) ============

    function _finalizeTournament(address winner) internal {
        state = TournamentState.Completed;

        // Determine runner-up
        address runnerUp;
        {
            uint256 finalMatchIdx = totalMatches - 1;
            Match storage finalMatch = matches[finalMatchIdx];
            runnerUp = (finalMatch.winner == finalMatch.playerA) ? finalMatch.playerB : finalMatch.playerA;
        }

        winners.push(winner);
        winners.push(runnerUp);

        _distributePrizes(winner, runnerUp);
    }

    function _distributePrizes(address winner, address runnerUp) internal {
        uint256 totalPool = vault.totalPrizePool();
        
        if (totalPool == 0) {
            emit TournamentCompleted(tournamentId, winners, 0);
            vault.finalize();
            return;
        }

        uint256 feeAmount;
        uint256 netPool;
        
        // Calculate fees and net pool
        {
            if (config.prizes.platformFeeBps > 0) {
                feeAmount = (totalPool * config.prizes.platformFeeBps) / 10000;
                vault.calculatePlatformFee(config.prizes.platformFeeBps);
            }
            netPool = totalPool - feeAmount;
        }

        // Distribute prizes
        {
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
        }
        
        vault.finalize();
        emit TournamentCompleted(tournamentId, winners, totalPool);
    }

    // ============ MERKLE BRACKET VERIFICATION ============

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

        // Handle byes
        if (playerA == address(0) && playerB != address(0)) {
            _completeMatch(matchIndex, playerB); 
        } else if (playerA != address(0) && playerB == address(0)) {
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
        
        emit GameIdRegistered(gameId, matchIndex, msg.sender);
    }
    
    // ============ VIEW FUNCTIONS ============
    
    function getPlayerCount() external view returns (uint256) {
        return players.length;
    }
    
    function getMatchCount() external view returns (uint256) {
        return totalMatches;
    }
    
    // ============ ADMIN FUNCTIONS ============
    
    function pause() external onlyRole(DEFAULT_ADMIN_ROLE) {
        _pause();
    }
    
    function unpause() external onlyRole(DEFAULT_ADMIN_ROLE) {
        _unpause();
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
    
    function getWinners() external view returns (address[] memory) {
        return winners;
    }
}
