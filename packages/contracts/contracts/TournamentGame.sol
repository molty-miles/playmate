// SPDX-License-Identifier: MIT
pragma solidity 0.8.20;

import "@openzeppelin/contracts/utils/cryptography/ECDSA.sol";
import "@openzeppelin/contracts/utils/cryptography/EIP712.sol";
import "@openzeppelin/contracts/access/AccessControl.sol";
import "@openzeppelin/contracts/utils/ReentrancyGuard.sol";

interface ITournament {
    function reportMatchResult(bytes32 gameId, address winner) external;
}

/**
 * @title TournamentGame
 * @notice Dedicated game contract for Tournament matches.
 * @dev Handles off-chain game sessions and reports results to Tournament contracts.
 *      No stakes are involved here; prizes are handled by the TournamentVault.
 * 
 * SECURITY FIXES APPLIED:
 * - M-06: Added matchIndex to signature for explicit match tracking
 * - L-02: Added indexed parameters to events
 * - L-04: Added DOMAIN_SEPARATOR getter
 */
contract TournamentGame is EIP712, AccessControl, ReentrancyGuard {
    using ECDSA for bytes32;

    // ============ ROLES ============
    bytes32 public constant GAME_SIGNER_ROLE = keccak256("GAME_SIGNER_ROLE");
    bytes32 public constant RELAYER_ROLE = keccak256("RELAYER_ROLE");

    // ============ STATE VARIABLES ============
    
    /// @notice Mapping to prevent replay attacks
    mapping(bytes32 => bool) public completedGames;
    
    /// @notice Track nonces per signer for replay protection
    mapping(address => uint256) public nonces;

    // ============ M-06 FIX: EIP-712 TYPE HASHES (includes matchIndex) ============
    
    /// @notice EIP-712 typehash for game result with matchIndex
    bytes32 private constant GAME_RESULT_TYPEHASH = 
        keccak256("GameResult(bytes32 gameId,address tournament,uint256 matchIndex,address winner,uint256 nonce,uint256 deadline)");

    // ============ EVENTS (L-02 FIX: Indexed parameters) ============
    
    event GameResultReported(
        bytes32 indexed gameId, 
        address indexed tournament,
        uint256 indexed matchIndex,
        address winner
    );

    // ============ ERRORS ============
    
    error InvalidSignature();
    error SignatureExpired(uint256 deadline);
    error GameAlreadyCompleted(bytes32 gameId);
    error UnauthorizedRelayer();
    error InvalidNonce(uint256 expected, uint256 received);
    error ZeroAddress();

    // ============ CONSTRUCTOR ============

    constructor(
        address _admin, 
        address _signer, 
        address _relayer
    ) EIP712("CheckersTournamentGame", "1") {
        if (_admin == address(0) || _signer == address(0) || _relayer == address(0)) {
            revert ZeroAddress();
        }
        
        _grantRole(DEFAULT_ADMIN_ROLE, _admin);
        _grantRole(GAME_SIGNER_ROLE, _signer);
        _grantRole(RELAYER_ROLE, _relayer);
    }

    // ============ CORE LOGIC ============

    /**
     * @notice M-06 FIX: Submit a signed game result with matchIndex
     * @param _gameId Unique Game ID
     * @param _tournament Address of the Tournament contract
     * @param _matchIndex The match index in the tournament bracket
     * @param _winner Address of the winner
     * @param _nonce Signer's nonce for replay protection
     * @param _deadline Expiration timestamp for the signature
     * @param _signature EIP-712 signature from GAME_SIGNER
     */
    function reportResult(
        bytes32 _gameId,
        address _tournament,
        uint256 _matchIndex,
        address _winner,
        uint256 _nonce,
        uint256 _deadline,
        bytes calldata _signature
    ) external nonReentrant {
        // 1. Check Replay
        if (completedGames[_gameId]) revert GameAlreadyCompleted(_gameId);

        // 2. Check Expiry
        if (block.timestamp > _deadline) revert SignatureExpired(_deadline);

        // 3. M-06 FIX: Verify Signature with matchIndex included
        bytes32 structHash = keccak256(abi.encode(
            GAME_RESULT_TYPEHASH,
            _gameId,
            _tournament,
            _matchIndex,
            _winner,
            _nonce,
            _deadline
        ));

        bytes32 digest = _hashTypedDataV4(structHash);
        address signer = ECDSA.recover(digest, _signature);

        if (!hasRole(GAME_SIGNER_ROLE, signer)) revert InvalidSignature();
        
        // Verify and increment nonce
        if (_nonce != nonces[signer]) revert InvalidNonce(nonces[signer], _nonce);
        nonces[signer]++;

        // 4. Mark Completed
        completedGames[_gameId] = true;

        // 5. Call Tournament
        ITournament(_tournament).reportMatchResult(_gameId, _winner);

        emit GameResultReported(_gameId, _tournament, _matchIndex, _winner);
    }
    
    /**
     * @notice Legacy report without nonce (for backward compatibility)
     * @dev Uses gameId hash as implicit nonce protection
     */
    function reportResultLegacy(
        bytes32 _gameId,
        address _tournament,
        address _winner,
        uint256 _deadline,
        bytes calldata _signature
    ) external nonReentrant {
        if (completedGames[_gameId]) revert GameAlreadyCompleted(_gameId);
        if (block.timestamp > _deadline) revert SignatureExpired(_deadline);

        // Legacy typehash without matchIndex
        bytes32 legacyTypehash = keccak256("GameResult(bytes32 gameId,address tournament,address winner,uint256 deadline)");
        
        bytes32 structHash = keccak256(abi.encode(
            legacyTypehash,
            _gameId,
            _tournament,
            _winner,
            _deadline
        ));

        bytes32 digest = _hashTypedDataV4(structHash);
        address signer = ECDSA.recover(digest, _signature);

        if (!hasRole(GAME_SIGNER_ROLE, signer)) revert InvalidSignature();

        completedGames[_gameId] = true;

        ITournament(_tournament).reportMatchResult(_gameId, _winner);

        emit GameResultReported(_gameId, _tournament, 0, _winner);
    }
    
    // ============ VIEW FUNCTIONS ============
    
    /**
     * @notice L-04 FIX: Get the EIP-712 domain separator
     */
    function DOMAIN_SEPARATOR() external view returns (bytes32) {
        return _domainSeparatorV4();
    }
    
    /**
     * @notice Get current nonce for a signer
     */
    function getNonce(address signer) external view returns (uint256) {
        return nonces[signer];
    }
    
    /**
     * @notice Check if a game has been completed
     */
    function isGameCompleted(bytes32 gameId) external view returns (bool) {
        return completedGames[gameId];
    }
}
