// SPDX-License-Identifier: MIT
pragma solidity 0.8.20;

import "@openzeppelin/contracts/access/AccessControl.sol";
import "@openzeppelin/contracts/proxy/Clones.sol";
import "@openzeppelin/contracts/utils/Pausable.sol";
import "@openzeppelin/contracts/utils/ReentrancyGuard.sol";
import "@openzeppelin/contracts/token/ERC20/IERC20.sol";
import "@openzeppelin/contracts/token/ERC20/utils/SafeERC20.sol";

// Interfaces for interaction
interface ITournament {
    function initialize(
        uint256 _tournamentId,
        TournamentParams calldata _params,
        address _vault,
        address _paymentToken
    ) external;
}

interface ITournamentVault {
    function initialize(address _paymentToken, address _factory) external;
    function setTournament(address _tournament) external;
    function transferOwnership(address newOwner) external;
    function depositPrizePool(uint256 amount) external;
}

// Shared Structs
struct TournamentParams {
    uint8 tournamentType; // 0 = Swiss, 1 = SingleElimination
    string name;
    string description;
    uint256 maxPlayers;
    uint8 registrationMode; // 0 = Free, 1 = Paid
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
 * @title TournamentFactory
 * @notice Factory for deploying Swiss and Single Elimination tournaments with dedicated Vaults.
 * @dev H-02 FIX: Platform fee cap aligned to 10% to match TournamentVault.
 * 
 * SECURITY FIXES APPLIED:
 * - H-02: Aligned MAX_PLATFORM_FEE_BPS to 1000 (10%)
 * - L-02: Added indexed parameters to events
 * - L-03: Improved ETH refund pattern with CEI
 */
contract TournamentFactory is AccessControl, Pausable, ReentrancyGuard {
    using Clones for address;
    using SafeERC20 for IERC20;

    // ============ CONSTANTS ============
    bytes32 public constant ADMIN_ROLE = keccak256("ADMIN_ROLE");
    
    // H-02 FIX: Aligned with TournamentVault (10% max, not 20%)
    uint256 private constant MAX_PLATFORM_FEE_BPS = 1000; // 10%
    uint256 private constant MAX_TOURNAMENTS = 100000; 
    
    // ============ STATE VARIABLES ============
    
    // Implementations
    address public swissImplementation;
    address public eliminationImplementation;
    address public vaultImplementation;
    address public tournamentGame; // Trusted Game Contract
    
    // Config
    IERC20 public paymentToken;
    address public feeCollector;
    uint256 public creationFee; // Native token fee (ETH/MATIC)

    // Tracking
    uint256 public tournamentCount;
    mapping(uint256 => address) public getTournamentAddress;
    mapping(uint256 => address) public getVaultAddress;
    mapping(address => bool) public isTournament;
    
    // ============ EVENTS (L-02 FIX: Indexed) ============
    
    event TournamentCreated(
        uint256 indexed tournamentId,
        address indexed tournamentAddress,
        address indexed vaultAddress,
        uint8 tournamentType,
        address creator
    );
    
    event ImplementationsUpdated(
        address indexed swiss, 
        address indexed elimination, 
        address vault, 
        address game
    );
    event CreationFeeUpdated(uint256 newFee);
    event FeeCollectorUpdated(address indexed newCollector);

    // ============ ERRORS ============
    
    error InvalidAddress();
    error InvalidTournamentType();
    error MaxTournamentsReached();
    error InsufficientCreationFee(uint256 sent, uint256 required);
    error NameRequired();
    error MinPlayersRequired();
    error HostRequired();
    error InvalidPrizeTotal(uint256 total);
    error PlatformFeeTooHigh(uint256 fee, uint256 max);
    error RefundFailed();

    // ============ CONSTRUCTOR ============

    constructor(
        address _swissImpl,
        address _eliminationImpl,
        address _vaultImpl,
        address _paymentToken,
        address _feeCollector,
        address _tournamentGame
    ) {
        if (_swissImpl == address(0)) revert InvalidAddress();
        if (_eliminationImpl == address(0)) revert InvalidAddress();
        if (_vaultImpl == address(0)) revert InvalidAddress();
        if (_paymentToken == address(0)) revert InvalidAddress();
        if (_feeCollector == address(0)) revert InvalidAddress();
        if (_tournamentGame == address(0)) revert InvalidAddress();

        swissImplementation = _swissImpl;
        eliminationImplementation = _eliminationImpl;
        vaultImplementation = _vaultImpl;
        paymentToken = IERC20(_paymentToken);
        feeCollector = _feeCollector;
        tournamentGame = _tournamentGame;

        _grantRole(DEFAULT_ADMIN_ROLE, msg.sender);
        _grantRole(ADMIN_ROLE, msg.sender);
    }

    // ============ CREATION ============

    /**
     * @notice Create a new tournament
     * @dev H-02 FIX: Validates platform fee against 10% cap
     */
    function createTournament(
        TournamentParams calldata params,
        uint256 initialPrizePool
    ) external payable nonReentrant whenNotPaused returns (uint256) {
        // 1. Spam Protection
        if (msg.value < creationFee) revert InsufficientCreationFee(msg.value, creationFee);
        if (tournamentCount >= MAX_TOURNAMENTS) revert MaxTournamentsReached();

        // 2. Validate Config
        _validateConfig(params);

        uint256 tournamentId = ++tournamentCount;

        // 3. Deploy Vault
        address vault = vaultImplementation.clone();
        ITournamentVault(vault).initialize(address(paymentToken), address(this));

        // 4. Deploy Tournament
        address impl;
        if (params.tournamentType == 0) {
            impl = swissImplementation;
        } else if (params.tournamentType == 1) {
            impl = eliminationImplementation;
        } else {
            revert InvalidTournamentType();
        }
        
        address tournament = impl.clone();

        // 5. Initialize Tournament
        TournamentParams memory finalParams = params;
        finalParams.gameAddress = tournamentGame;

        ITournament(tournament).initialize(
            tournamentId,
            finalParams,
            vault,
            address(paymentToken)
        );

        // 6. Link Vault to Tournament
        ITournamentVault(vault).setTournament(tournament);

        // 7. Handle Initial Prize Pool
        if (initialPrizePool > 0) {
            paymentToken.safeTransferFrom(msg.sender, vault, initialPrizePool);
            ITournamentVault(vault).depositPrizePool(initialPrizePool);
        }

        // 8. Storage & Events
        getTournamentAddress[tournamentId] = tournament;
        getVaultAddress[tournamentId] = vault;
        isTournament[tournament] = true;

        emit TournamentCreated(
            tournamentId, 
            tournament, 
            vault, 
            params.tournamentType, 
            msg.sender
        );

        // L-03 FIX: Improved refund pattern with CEI
        uint256 excess = msg.value - creationFee;
        if (excess > 0) {
            // State changes complete, now do external call
            (bool success, ) = payable(msg.sender).call{value: excess}("");
            if (!success) revert RefundFailed();
        }

        return tournamentId;
    }

    // ============ INTERNAL CHECKS ============

    /**
     * @notice H-02 FIX: Validate config with aligned fee cap
     */
    function _validateConfig(TournamentParams calldata params) internal pure {
        if (bytes(params.name).length == 0) revert NameRequired();
        if (params.maxPlayers < 2) revert MinPlayersRequired();
        if (params.host == address(0)) revert HostRequired();
        
        // Validate Prize Math
        uint256 total = params.prizes.firstPlaceBps + 
                        params.prizes.secondPlaceBps + 
                        params.prizes.thirdPlaceBps + 
                        params.prizes.fourthPlaceBps + 
                        params.prizes.platformFeeBps;
        
        if (total != 10000) revert InvalidPrizeTotal(total);
        
        // H-02 FIX: Aligned with TournamentVault cap (10%)
        if (params.prizes.platformFeeBps > MAX_PLATFORM_FEE_BPS) {
            revert PlatformFeeTooHigh(params.prizes.platformFeeBps, MAX_PLATFORM_FEE_BPS);
        }
    }

    // ============ ADMIN ============

    function withdrawFees(address recipient) external onlyRole(ADMIN_ROLE) nonReentrant {
        if (recipient == address(0)) revert InvalidAddress();
        uint256 balance = address(this).balance;
        (bool success, ) = payable(recipient).call{value: balance}("");
        if (!success) revert RefundFailed();
    }

    function setCreationFee(uint256 _fee) external onlyRole(ADMIN_ROLE) {
        creationFee = _fee;
        emit CreationFeeUpdated(_fee);
    }
    
    function setFeeCollector(address _collector) external onlyRole(ADMIN_ROLE) {
        if (_collector == address(0)) revert InvalidAddress();
        feeCollector = _collector;
        emit FeeCollectorUpdated(_collector);
    }

    function updateImplementations(
        address _swiss, 
        address _elim, 
        address _vault,
        address _game
    ) external onlyRole(ADMIN_ROLE) {
        if (_swiss == address(0) || _elim == address(0) || 
            _vault == address(0) || _game == address(0)) {
            revert InvalidAddress();
        }
        swissImplementation = _swiss;
        eliminationImplementation = _elim;
        vaultImplementation = _vault;
        tournamentGame = _game;
        emit ImplementationsUpdated(_swiss, _elim, _vault, _game);
    }
    
    function pause() external onlyRole(ADMIN_ROLE) {
        _pause();
    }
    
    function unpause() external onlyRole(ADMIN_ROLE) {
        _unpause();
    }
    
    // ============ VIEW FUNCTIONS ============
    
    function getMaxPlatformFeeBps() external pure returns (uint256) {
        return MAX_PLATFORM_FEE_BPS;
    }
}