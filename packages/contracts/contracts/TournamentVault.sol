// SPDX-License-Identifier: MIT
pragma solidity 0.8.20;

import "@openzeppelin/contracts-upgradeable/access/OwnableUpgradeable.sol";
import "@openzeppelin/contracts-upgradeable/utils/ReentrancyGuardUpgradeable.sol";
import "@openzeppelin/contracts/token/ERC20/IERC20.sol";
import "@openzeppelin/contracts/token/ERC20/utils/SafeERC20.sol";

/**
 * @title TournamentVault
 * @notice Escrow vault for tournament prize pools with emergency refund protection.
 * @dev Implements strict accounting, access control, Clones support, and 7-day emergency escape hatch.
 */
contract TournamentVault is OwnableUpgradeable, ReentrancyGuardUpgradeable {
    using SafeERC20 for IERC20;

    // ============ Constants ============
    
    /// @notice Emergency timeout after which players can reclaim funds
    uint256 public constant EMERGENCY_TIMEOUT = 7 days;

    // ============ State Variables ============

    IERC20 public paymentToken;
    address public factory;
    address public tournament;
    
    /// @notice Timestamp when vault was created (for emergency timeout)
    uint256 public createdAt;
    
    /// @notice Whether tournament has been finalized
    bool public isFinalized;

    uint256 public totalPrizePool;
    uint256 public claimedAmount;
    uint256 public platformFee;
    
    /// @notice Ensures fees are calculated exactly once
    bool public feeCalculated; 

    mapping(address => uint256) public claimableAmount;
    mapping(address => bool) public hasClaimed;
    
    /// @notice C-01 FIX: Track individual player deposits for emergency refund
    mapping(address => uint256) public playerDeposit;
    /// @notice Track if player claimed emergency refund
    mapping(address => bool) public hasEmergencyRefund;

    // ============ Events ============

    event VaultInitialized(address paymentToken, address factory, uint256 createdAt);
    event PrizePoolDeposited(address indexed depositor, uint256 amount);
    event PlayerDeposited(address indexed player, uint256 amount);
    event PrizeReleased(address indexed winner, uint256 amount);
    event PlatformFeeCalculated(uint256 baseAmount, uint256 feeAmount);
    event PlatformFeeClaimed(address indexed recipient, uint256 amount);
    event FundsRecovered(address token, uint256 amount);
    event EmergencyRefund(address indexed player, uint256 amount);
    event TournamentFinalized(uint256 timestamp);

    // ============ Errors ============
    
    error CallerNotTournament();
    error UnauthorizedDepositor();
    error TournamentAlreadySet();
    error InvalidAddress();
    error AlreadyFinalized();
    error NotFinalized();
    error EmergencyTimeoutNotReached(uint256 currentTime, uint256 requiredTime);
    error AlreadyClaimedEmergencyRefund();
    error NoDepositToRefund();
    error FeeAlreadyCalculated();
    error FeeExceedsLimit(uint256 provided, uint256 maxAllowed);
    error NothingToClaim();
    error InsufficientVaultBalance();

    // ============ Modifiers ============

    modifier onlyTournament() {
        if (msg.sender != tournament) revert CallerNotTournament();
        _;
    }

    modifier onlyDepositor() {
        if (msg.sender != factory && msg.sender != tournament) revert UnauthorizedDepositor();
        _;
    }
    
    modifier notFinalized() {
        if (isFinalized) revert AlreadyFinalized();
        _;
    }

    // ============ Initialization ============

    /// @custom:oz-upgrades-unsafe-allow constructor
    constructor() {
        _disableInitializers();
    }

    /**
     * @notice Initialize the clone
     */
    function initialize(address _paymentToken, address _factory) external initializer {
        if (_paymentToken == address(0) || _factory == address(0)) revert InvalidAddress();

        __Ownable_init(msg.sender);
        __ReentrancyGuard_init();
        
        paymentToken = IERC20(_paymentToken);
        factory = _factory;
        createdAt = block.timestamp;
        
        _transferOwnership(_factory);

        emit VaultInitialized(_paymentToken, _factory, block.timestamp);
    }

    /**
     * @notice Set the tournament address (one-time only)
     */
    function setTournament(address _tournament) external onlyOwner {
        if (tournament != address(0)) revert TournamentAlreadySet();
        if (_tournament == address(0)) revert InvalidAddress();
        tournament = _tournament;
    }

    // ============ Core Logic ============

    /**
     * @notice Record a deposit to the prize pool (from host/sponsor)
     */
    function depositPrizePool(uint256 amount) external onlyDepositor {
        totalPrizePool += amount;
        emit PrizePoolDeposited(msg.sender, amount);
    }
    
    /**
     * @notice C-01 FIX: Record individual player deposit for emergency refund tracking
     * @dev Called by tournament contract when player registers with entry fee
     */
    function recordPlayerDeposit(address player, uint256 amount) external onlyTournament {
        if (player == address(0)) revert InvalidAddress();
        playerDeposit[player] += amount;
        totalPrizePool += amount;
        emit PlayerDeposited(player, amount);
    }

    /**
     * @notice Allocates winnings to a specific address
     */
    function setClaimableAmount(address winner, uint256 amount) external onlyTournament {
        if (winner == address(0)) revert InvalidAddress();
        claimableAmount[winner] += amount;
    }

    /**
     * @notice Calculate the platform fee (can only be called once)
     */
    function calculatePlatformFee(uint256 feeBps) external onlyTournament {
        if (feeCalculated) revert FeeAlreadyCalculated();
        if (feeBps > 1000) revert FeeExceedsLimit(feeBps, 1000);
        
        platformFee = (totalPrizePool * feeBps) / 10000;
        feeCalculated = true;

        emit PlatformFeeCalculated(totalPrizePool, platformFee);
    }
    
    /**
     * @notice Mark tournament as finalized (prevents emergency refunds)
     */
    function finalize() external onlyTournament {
        isFinalized = true;
        emit TournamentFinalized(block.timestamp);
    }

    /**
     * @notice Claim the platform fee
     */
    function claimPlatformFee(address recipient) external onlyOwner nonReentrant {
        if (recipient == address(0)) revert InvalidAddress();
        if (platformFee == 0) revert NothingToClaim();
        
        uint256 amount = platformFee;
        platformFee = 0;

        paymentToken.safeTransfer(recipient, amount);
        
        emit PlatformFeeClaimed(recipient, amount);
    }

    /**
     * @notice Claim winnings for the caller
     */
    function claimPrize() external nonReentrant {
        uint256 amount = claimableAmount[msg.sender];
        if (amount == 0) revert NothingToClaim();
        
        if (paymentToken.balanceOf(address(this)) < amount) revert InsufficientVaultBalance();

        claimableAmount[msg.sender] = 0;
        hasClaimed[msg.sender] = true;
        claimedAmount += amount;

        paymentToken.safeTransfer(msg.sender, amount);

        emit PrizeReleased(msg.sender, amount);
    }

    // ============ C-01 FIX: Emergency Refund ============

    /**
     * @notice C-01 FIX: Emergency escape hatch if tournament stalls
     * @dev Players can reclaim their entry fee after 7 days if tournament isn't finalized
     */
    function emergencyRefund() external nonReentrant notFinalized {
        uint256 timeoutTime = createdAt + EMERGENCY_TIMEOUT;
        if (block.timestamp < timeoutTime) {
            revert EmergencyTimeoutNotReached(block.timestamp, timeoutTime);
        }
        
        uint256 deposit = playerDeposit[msg.sender];
        if (deposit == 0) revert NoDepositToRefund();
        if (hasEmergencyRefund[msg.sender]) revert AlreadyClaimedEmergencyRefund();
        
        hasEmergencyRefund[msg.sender] = true;
        playerDeposit[msg.sender] = 0;
        
        paymentToken.safeTransfer(msg.sender, deposit);
        
        emit EmergencyRefund(msg.sender, deposit);
    }
    
    /**
     * @notice Check if emergency refund is available
     */
    function canEmergencyRefund(address player) external view returns (bool) {
        if (isFinalized) return false;
        if (block.timestamp < createdAt + EMERGENCY_TIMEOUT) return false;
        if (playerDeposit[player] == 0) return false;
        if (hasEmergencyRefund[player]) return false;
        return true;
    }
    
    /**
     * @notice Get time remaining until emergency refund available
     */
    function timeUntilEmergencyRefund() external view returns (uint256) {
        if (isFinalized) return type(uint256).max;
        uint256 timeoutTime = createdAt + EMERGENCY_TIMEOUT;
        if (block.timestamp >= timeoutTime) return 0;
        return timeoutTime - block.timestamp;
    }

    // ============ Admin ============

    /**
     * @notice Recover accidentally sent non-payment tokens
     */
    function recoverERC20(address tokenAddress, uint256 tokenAmount) external onlyOwner nonReentrant {
        if (tokenAddress == address(paymentToken)) revert InvalidAddress();
        IERC20(tokenAddress).safeTransfer(msg.sender, tokenAmount);
        emit FundsRecovered(tokenAddress, tokenAmount);
    }
}