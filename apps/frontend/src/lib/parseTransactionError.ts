/**
 * Parse transaction errors and return user-friendly messages
 */

export interface ParsedError {
  title: string;
  message: string;
  suggestion?: string;
}

export function parseTransactionError(error: any): ParsedError {
  const errorString = error?.message || error?.toString() || '';
  const errorCode = error?.code;
  
  console.log('🔍 Parsing transaction error:', { error, errorString, errorCode });

  // User rejected transaction
  if (
    errorCode === 4001 ||
    errorCode === 'ACTION_REJECTED' ||
    errorString.includes('User rejected') ||
    errorString.includes('User denied') ||
    errorString.includes('user rejected') ||
    errorString.includes('rejected the request')
  ) {
    return {
      title: 'Transaction Cancelled',
      message: 'You cancelled the transaction.',
      suggestion: 'Click "Create Game" again when you\'re ready to proceed.',
    };
  }

  // Insufficient USDC balance
  if (
    errorString.includes('insufficient') ||
    errorString.includes('ERC20: transfer amount exceeds balance') ||
    errorString.includes('transfer amount exceeds balance') ||
    errorString.includes('exceeds balance')
  ) {
    return {
      title: 'Insufficient USDC Balance',
      message: 'You don\'t have enough USDC to create this game.',
      suggestion: 'Please add USDC to your wallet and try again.',
    };
  }

  // Insufficient gas/ETH
  if (
    errorString.includes('insufficient funds for gas') ||
    errorString.includes('insufficient funds') ||
    errorString.includes('gas required exceeds allowance')
  ) {
    return {
      title: 'Insufficient ETH for Gas',
      message: 'You don\'t have enough ETH to pay for transaction gas.',
      suggestion: 'Please add some ETH to your wallet and try again.',
    };
  }

  // Network/RPC errors
  if (
    errorString.includes('network') ||
    errorString.includes('timeout') ||
    errorString.includes('fetch') ||
    errorString.includes('ETIMEDOUT') ||
    errorString.includes('ECONNREFUSED')
  ) {
    return {
      title: 'Network Error',
      message: 'Unable to connect to the blockchain network.',
      suggestion: 'Please check your internet connection and try again.',
    };
  }

  // Contract errors
  if (errorString.includes('execution reverted')) {
    // Try to extract revert reason
    const revertMatch = errorString.match(/execution reverted: (.+?)(?:\n|$)/);
    const revertReason = revertMatch ? revertMatch[1] : 'Transaction failed';
    
    return {
      title: 'Transaction Failed',
      message: revertReason,
      suggestion: 'Please check the transaction details and try again.',
    };
  }

  // Token not supported
  if (errorString.includes('TokenNotSupported')) {
    return {
      title: 'Token Not Supported',
      message: 'The selected token is not supported by the contract.',
      suggestion: 'Please contact support if this issue persists.',
    };
  }

  // Nonce too low (transaction already processed)
  if (
    errorString.includes('nonce too low') ||
    errorString.includes('already known')
  ) {
    return {
      title: 'Transaction Already Processed',
      message: 'This transaction has already been submitted.',
      suggestion: 'Please refresh the page and try again.',
    };
  }

  // Gas price too low
  if (errorString.includes('replacement transaction underpriced')) {
    return {
      title: 'Gas Price Too Low',
      message: 'The gas price is too low for this transaction.',
      suggestion: 'Please try again with a higher gas price.',
    };
  }

  // Wallet not connected
  if (
    errorString.includes('wallet') ||
    errorString.includes('not connected') ||
    errorString.includes('no provider')
  ) {
    return {
      title: 'Wallet Not Connected',
      message: 'Your wallet is not connected.',
      suggestion: 'Please connect your wallet and try again.',
    };
  }

  // Generic error
  return {
    title: 'Transaction Failed',
    message: errorString || 'An unknown error occurred.',
    suggestion: 'Please try again or contact support if the issue persists.',
  };
}

/**
 * Format error for display to user
 */
export function formatErrorMessage(parsedError: ParsedError): string {
  let message = `${parsedError.title}: ${parsedError.message}`;
  if (parsedError.suggestion) {
    message += `\n\n${parsedError.suggestion}`;
  }
  return message;
}
