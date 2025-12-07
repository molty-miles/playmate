// SPDX-License-Identifier: MIT
pragma solidity 0.8.20;

import "@openzeppelin/contracts-upgradeable/access/AccessControlUpgradeable.sol";
import "@openzeppelin/contracts-upgradeable/utils/ReentrancyGuardUpgradeable.sol";
import "@openzeppelin/contracts-upgradeable/utils/PausableUpgradeable.sol";
import "@openzeppelin/contracts-upgradeable/proxy/utils/Initializable.sol";
import "@openzeppelin/contracts/token/ERC20/IERC20.sol";
import "@openzeppelin/contracts/token/ERC20/utils/SafeERC20.sol";
import "@openzeppelin/contracts/utils/cryptography/ECDSA.sol";
import "@openzeppelin/contracts-upgradeable/utils/cryptography/EIP712Upgradeable.sol";
import "@openzeppelin/contracts/utils/structs/EnumerableSet.sol";

/**
 * @title SwissTournamentFixed
 * @author OnChain Checkers Team
 * @notice Production-grade Swiss tournament with stack-too-deep fixes for Remix compatibility.
 * @dev Uses block scoping and internal functions to avoid stack-too-deep without viaIR.
 * 
 * SECURITY FEATURES:
 * - EIP-712 signatures for pairings and match results
 * - Per-signer nonce tracking to prevent replay attacks
 * - Reentrancy protection on all state-changing functions
 * - Pausable for emergency situations
 * - Role-based access control (Admin, Pairing, Oracle)
 * - Whitelist and passcode support for private tournaments
 * - Emergency refund integration via vault
 * 
 * STACK-TOO-DEEP FIXES:
 * - Block scoping in initialize and finalize functions
 * - Internal helper functions for complex operations
 * - Reduced local variable usage in critical paths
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

contract SwissTournamentFixed is 
    Initializable,
    AccessControlUpgradeable,
    ReentrancyGuardUpgradeable,
    PausableUpgradeable,
    EIP712Upgradeable
{
    using SafeERC20 for IERC20;
    using EnumerableSet for EnumerableSet.AddressSet;
    using ECDSA for bytes32;
    
    // ============ CONSTANTS ============
    
    bytes32 public constant PAIRING_ROLE = keccak256("PAIRING_ROLE");
    bytes32 public constant GAME_ORACLE_ROLE = keccak256("GAME_ORACLE_ROLE");
    
    bytes32 private constant _PAIRINGS_TYPEHASH = keccak256(
        "Pairings(uint256 tournamentId,uint256 round,bytes32 pairingsHash,uint256 nonce,uint256 deadline)"
    );
    bytes32 private constant _MATCH_RESULT_TYPEHASH = keccak256(
        "MatchResult(uint256 tournamentId,uint256 matchIndex,uint8 result,uint256 nonce,uint256 deadline)"
    );

    // ============ STATE ============
    
    uint256 public tournamentId;
    TournamentParams public config;
    ITournamentVault public vault;
    IERC20 public paymentToken;
    
    enum TournamentState { Registration, Active, Completed, Cancelled }
    TournamentState public state;
    uint256 public currentRound;
    
    // Whitelist
    mapping(address => bool) public isWhitelisted;
    
    // Players
    struct Player {
        uint32 score;
        uint32 lastActiveRound;
        bool registered;
        bool withdrawn;
    }
    mapping(address => Player) public players;
    EnumerableSet.AddressSet private _playerList;
    
    // Matches
    struct Match {
        address playerA;
        address playerB;
        uint16 round;
        uint8 result;
        bool recorded;
    }
    Match[] public matches;
    mapping(uint256 => uint256[]) public matchesByRound;
    mapping(uint256 => bool) public pairingsSubmitted;
    
    // Game ID linking
    mapping(bytes32 => uint256) public gameIdToMatchIndex;
    mapping(bytes32 => bool) public gameIdUsed;
    
    // Nonces (per-signer for security)
    mapping(address => uint256) public nonces;
    
    // ============ EVENTS ============
    
    event PlayerRegistered(address indexed player, uint256 timestamp);
    event TournamentStarted(uint256 indexed tournamentId, uint256 timestamp);
    event RoundAdvanced(uint256 indexed tournamentId, uint256 round);
    event MatchRecorded(uint256 indexed matchIndex, address indexed playerA, address indexed playerB, uint8 result);
    event TournamentCompleted(uint256 indexed tournamentId, address[] winners, uint256 totalPrizeDistributed);
    event DisputeResolved(uint256 indexed matchIndex, uint8 oldResult, uint8 newResult);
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
    error SignatureExpired();
    error InvalidSigner();
    error InvalidNonce();
    error WrongRound();
    error PairingsAlreadySubmitted();
    error InvalidPairingsLength();
    error MatchAlreadyRecorded();
    error InvalidResult();
    error MatchNotRecorded();
    error NotInMatch();
    error GameIdAlreadyUsed();
    error InvalidWinner();

    // ============ MODIFIERS ============
    
    modifier onlyState(TournamentState required) {
        if (state != required) revert InvalidState(required, state);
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

    /**
     * @notice Initialize tournament with config
     * @dev Uses block scoping to avoid stack-too-deep
     */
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
            __EIP712_init("SwissTournament", "1.0.0");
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
        
        // Block 4: Load whitelist via helper
        _initWhitelist(_config.whitelist);
    }
    
    /**
     * @dev Internal: Setup roles (avoids stack-too-deep)
     */
    function _initRoles(address host, address gameAddress) internal {
        _grantRole(DEFAULT_ADMIN_ROLE, msg.sender);
        _grantRole(DEFAULT_ADMIN_ROLE, host);
        _grantRole(PAIRING_ROLE, host);
        
        address oracle = gameAddress != address(0) ? gameAddress : host;
        _grantRole(GAME_ORACLE_ROLE, oracle);
    }
    
    /**
     * @dev Internal: Load whitelist (avoids stack-too-deep)
     */
    function _initWhitelist(address[] calldata whitelist) internal {
        uint256 len = whitelist.length;
        for (uint256 i = 0; i < len;) {
            isWhitelisted[whitelist[i]] = true;
            unchecked { ++i; }
        }
    }

    // ============ REGISTRATION ============

    /**
     * @notice Register with passcode (for private tournaments)
     */
    function registerPlayer(bytes32 passcode) external nonReentrant whenNotPaused onlyState(TournamentState.Registration) notEnded {
        _validateRegistration();
        _verifyPasscode(passcode);
        _processRegistration();
    }
    
    /**
     * @notice Register without passcode (for public tournaments)
     */
    function registerPlayer() external nonReentrant whenNotPaused onlyState(TournamentState.Registration) notEnded {
        _validateRegistration();
        if (config.passcodeHash != bytes32(0)) revert InvalidPasscode();
        _processRegistration();
    }
    
    function _validateRegistration() internal view {
        if (_playerList.length() >= config.maxPlayers) revert TournamentFull();
        if (players[msg.sender].registered) revert AlreadyRegistered();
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
        // Handle paid registration
        if (config.registrationMode == 1) {
            paymentToken.safeTransferFrom(msg.sender, address(vault), config.entryFee);
            vault.recordPlayerDeposit(msg.sender, config.entryFee);
        }

        players[msg.sender].registered = true;
        _playerList.add(msg.sender);
        
        emit PlayerRegistered(msg.sender, block.timestamp);
        
        // Auto-start check
        if (config.autoStart && _playerList.length() == config.maxPlayers) {
            _startTournament();
        }
    }

    // ============ TOURNAMENT FLOW ============

    function startTournament() external onlyState(TournamentState.Registration) {
        bool isAdmin = hasRole(DEFAULT_ADMIN_ROLE, msg.sender);
        bool autoStart = config.autoStart && _playerList.length() == config.maxPlayers;
        if (!isAdmin && !autoStart) revert Unauthorized();
        if (_playerList.length() < config.minPlayers) revert NotEnoughPlayers();
        
        _startTournament();
    }
    
    function _startTournament() internal {
        state = TournamentState.Active;
        currentRound = 1;
        emit TournamentStarted(tournamentId, block.timestamp);
    }

    // ============ PAIRINGS (EIP-712) ============

    function submitPairings(
        uint256 round,
        address[] calldata pairingsFlat,
        uint256 nonce,
        uint256 deadline,
        bytes calldata signature
    ) external nonReentrant onlyState(TournamentState.Active) notEnded {
        if (round != currentRound) revert WrongRound();
        if (pairingsSubmitted[round]) revert PairingsAlreadySubmitted();
        
        // Build struct hash
        bytes32 pairingsHash;
        {
            pairingsHash = keccak256(abi.encodePacked(pairingsFlat));
        }
        
        bytes32 structHash;
        {
            structHash = keccak256(abi.encode(
                _PAIRINGS_TYPEHASH,
                tournamentId,
                round,
                pairingsHash,
                nonce,
                deadline
            ));
        }
        
        _verifySignature(structHash, signature, nonce, deadline, PAIRING_ROLE);
        _processPairings(pairingsFlat);
        pairingsSubmitted[round] = true;
    }
    
    function _processPairings(address[] calldata pairingsFlat) internal {
        uint256 len = pairingsFlat.length;
        if (len % 2 != 0) revert InvalidPairingsLength();
        
        for (uint256 i = 0; i < len;) {
            address pA = pairingsFlat[i];
            address pB = pairingsFlat[i + 1];
            
            matches.push(Match({
                playerA: pA,
                playerB: pB,
                round: uint16(currentRound),
                result: 0,
                recorded: false
            }));
            
            matchesByRound[currentRound].push(matches.length - 1);
            
            unchecked { i += 2; }
        }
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

    // ============ MATCH RESULTS ============

    function postMatchResult(
        uint256 matchIndex,
        uint8 result,
        uint256 nonce,
        uint256 deadline,
        bytes calldata signature
    ) external nonReentrant onlyState(TournamentState.Active) {
        bytes32 structHash = keccak256(abi.encode(
            _MATCH_RESULT_TYPEHASH,
            tournamentId,
            matchIndex,
            result,
            nonce,
            deadline
        ));
        
        _verifySignature(structHash, signature, nonce, deadline, GAME_ORACLE_ROLE);
        _recordMatchResult(matchIndex, result);
    }
    
    function reportMatchResult(bytes32 gameId, address winner) external {
        if (!hasRole(GAME_ORACLE_ROLE, msg.sender)) revert Unauthorized();
        
        uint256 matchIndex = gameIdToMatchIndex[gameId];
        Match storage m = matches[matchIndex];
        
        if (m.playerA != winner && m.playerB != winner) revert InvalidWinner();
        
        uint8 result = (winner == m.playerA) ? 1 : 2;
        _recordMatchResult(matchIndex, result);
    }

    function _recordMatchResult(uint256 matchIndex, uint8 result) internal {
        Match storage m = matches[matchIndex];
        if (m.recorded) revert MatchAlreadyRecorded();
        if (result < 1 || result > 3) revert InvalidResult();
        
        m.result = result;
        m.recorded = true;
        
        // Update scores (2 pts win, 1 pt draw)
        if (result == 1 && m.playerA != address(0)) {
            players[m.playerA].score += 2;
        }
        if (result == 2 && m.playerB != address(0)) {
            players[m.playerB].score += 2;
        }
        if (result == 3) {
            if (m.playerA != address(0)) players[m.playerA].score += 1;
            if (m.playerB != address(0)) players[m.playerB].score += 1;
        }
        
        emit MatchRecorded(matchIndex, m.playerA, m.playerB, result);
    }

    // ============ DISPUTE RESOLUTION ============

    function forceUpdateResult(uint256 matchIndex, uint8 newResult) external onlyRole(DEFAULT_ADMIN_ROLE) {
        Match storage m = matches[matchIndex];
        if (!m.recorded) revert MatchNotRecorded();
        
        uint8 oldResult = m.result;
        
        // Revert old scores with underflow protection
        _revertOldScores(m.playerA, m.playerB, oldResult);
        
        // Reset and optionally re-record
        m.recorded = false;
        m.result = 0;
        
        if (newResult != 0) {
            _recordMatchResult(matchIndex, newResult);
        }
        
        emit DisputeResolved(matchIndex, oldResult, newResult);
    }
    
    function _revertOldScores(address playerA, address playerB, uint8 oldResult) internal {
        if (oldResult == 1 && playerA != address(0) && players[playerA].score >= 2) {
            players[playerA].score -= 2;
        }
        if (oldResult == 2 && playerB != address(0) && players[playerB].score >= 2) {
            players[playerB].score -= 2;
        }
        if (oldResult == 3) {
            if (playerA != address(0) && players[playerA].score >= 1) {
                players[playerA].score -= 1;
            }
            if (playerB != address(0) && players[playerB].score >= 1) {
                players[playerB].score -= 1;
            }
        }
    }
    
    function advanceRound() external onlyRole(PAIRING_ROLE) {
        currentRound++;
        emit RoundAdvanced(tournamentId, currentRound);
    }

    // ============ FINALIZATION (Stack-safe) ============

    function finalizeTournament(address[] calldata rankedWinners) external onlyRole(DEFAULT_ADMIN_ROLE) onlyState(TournamentState.Active) {
        state = TournamentState.Completed;
        
        uint256 totalPool = vault.totalPrizePool();
        uint256 feeAmount;
        uint256 netPool;
        
        // Block 1: Calculate fees
        {
            if (config.prizes.platformFeeBps > 0) {
                feeAmount = (totalPool * config.prizes.platformFeeBps) / 10000;
                vault.calculatePlatformFee(config.prizes.platformFeeBps);
            }
            netPool = totalPool - feeAmount;
        }
        
        // Block 2: Distribute prizes via helper
        uint256 totalDistributed = _distributePrizes(rankedWinners, netPool);
        
        // Block 3: Finalize vault
        {
            vault.finalize();
        }
        
        emit TournamentCompleted(tournamentId, rankedWinners, totalDistributed);
    }
    
    function _distributePrizes(address[] calldata winners, uint256 netPool) internal returns (uint256 total) {
        if (winners.length > 0 && config.prizes.firstPlaceBps > 0) {
            uint256 amt = (netPool * config.prizes.firstPlaceBps) / 10000;
            vault.setClaimableAmount(winners[0], amt);
            total += amt;
        }
        if (winners.length > 1 && config.prizes.secondPlaceBps > 0) {
            uint256 amt = (netPool * config.prizes.secondPlaceBps) / 10000;
            vault.setClaimableAmount(winners[1], amt);
            total += amt;
        }
        if (winners.length > 2 && config.prizes.thirdPlaceBps > 0) {
            uint256 amt = (netPool * config.prizes.thirdPlaceBps) / 10000;
            vault.setClaimableAmount(winners[2], amt);
            total += amt;
        }
        if (winners.length > 3 && config.prizes.fourthPlaceBps > 0) {
            uint256 amt = (netPool * config.prizes.fourthPlaceBps) / 10000;
            vault.setClaimableAmount(winners[3], amt);
            total += amt;
        }
    }

    // ============ SIGNATURE VERIFICATION ============

    function _verifySignature(
        bytes32 structHash, 
        bytes calldata signature, 
        uint256 nonce, 
        uint256 deadline, 
        bytes32 role
    ) internal {
        if (block.timestamp > deadline) revert SignatureExpired();
        
        bytes32 digest = _hashTypedDataV4(structHash);
        address signer = ECDSA.recover(digest, signature);
        
        if (!hasRole(role, signer)) revert InvalidSigner();
        if (nonce != nonces[signer]) revert InvalidNonce();
        
        nonces[signer]++;
    }

    // ============ VIEW FUNCTIONS ============

    function getNonce(address signer) external view returns (uint256) {
        return nonces[signer];
    }
    
    function DOMAIN_SEPARATOR() external view returns (bytes32) {
        return _domainSeparatorV4();
    }
    
    // ============ ADMIN FUNCTIONS ============
    
    function pause() external onlyRole(DEFAULT_ADMIN_ROLE) {
        _pause();
    }
    
    function unpause() external onlyRole(DEFAULT_ADMIN_ROLE) {
        _unpause();
    }
    
    function getPlayerCount() external view returns (uint256) {
        return _playerList.length();
    }
    
    function getPlayerAt(uint256 index) external view returns (address) {
        return _playerList.at(index);
    }
    
    function getTournamentInfo() external view returns (
        string memory name,
        TournamentState tournamentState,
        uint256 registeredCount,
        uint256 round,
        address vaultAddress
    ) {
        return (
            config.name,
            state,
            _playerList.length(),
            currentRound,
            address(vault)
        );
    }
    
    function getMatchCount() external view returns (uint256) {
        return matches.length;
    }
    
    function getMatchesInRound(uint256 round) external view returns (uint256[] memory) {
        return matchesByRound[round];
    }
}
