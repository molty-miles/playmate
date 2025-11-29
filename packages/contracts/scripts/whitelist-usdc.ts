import { ethers } from "hardhat";

/**
 * Script to whitelist USDC token on CheckersEscrowV4 contract
 * This fixes the TokenNotSupported error when creating games
 */
async function main() {
  console.log("\n🔧 Whitelisting USDC on CheckersEscrowV4...\n");

  // Contract address on Base Sepolia
  const ESCROW_ADDRESS = "0x43a7feb2cfa522000228374cad606b5673C4dAF1";
  
  // USDC address on Base Sepolia (official Circle USDC)
  const USDC_SEPOLIA = "0x036CbD53842c5426634e7929541eC2318f3dCF7e";
  
  // Minimum stake: 1 USDC (6 decimals)
  const MIN_STAKE = ethers.parseUnits("1", 6);

  // Get the contract instance
  const CheckersEscrowV4 = await ethers.getContractFactory("CheckersEscrowV4");
  const escrow = CheckersEscrowV4.attach(ESCROW_ADDRESS);

  console.log("📋 Configuration:");
  console.log("  Contract:", ESCROW_ADDRESS);
  console.log("  USDC Token:", USDC_SEPOLIA);
  console.log("  Min Stake:", ethers.formatUnits(MIN_STAKE, 6), "USDC");
  console.log("");

  // Check current signer
  const [signer] = await ethers.getSigners();
  console.log("👤 Signer:", signer.address);
  console.log("");

  // Check if token is already whitelisted
  try {
    const isWhitelisted = await escrow.isTokenWhitelisted(USDC_SEPOLIA);
    console.log("📊 Current status:");
    console.log("  Is whitelisted:", isWhitelisted);
    
    if (isWhitelisted) {
      console.log("\n✅ USDC is already whitelisted!");
      const currentMinStake = await escrow.minStakeAmount(USDC_SEPOLIA);
      console.log("  Current min stake:", ethers.formatUnits(currentMinStake, 6), "USDC");
      return;
    }
  } catch (error) {
    console.log("⚠️  Could not check current status (contract may not have view functions)");
  }

  console.log("\n⚙️  Calling setTokenConfig...");
  
  try {
    const tx = await escrow.setTokenConfig(USDC_SEPOLIA, true, MIN_STAKE);
    console.log("📤 Transaction sent:", tx.hash);
    console.log("⏳ Waiting for confirmation...");
    
    const receipt = await tx.wait();
    console.log("✅ Transaction confirmed!");
    console.log("   Block:", receipt?.blockNumber);
    console.log("   Gas used:", receipt?.gasUsed.toString());
    
    console.log("\n🎉 USDC successfully whitelisted!");
    console.log("   Token:", USDC_SEPOLIA);
    console.log("   Min Stake:", ethers.formatUnits(MIN_STAKE, 6), "USDC");
    
  } catch (error: any) {
    console.error("\n❌ Error whitelisting token:");
    
    if (error.message.includes("AccessControl")) {
      console.error("   You don't have admin access to this contract.");
      console.error("   Only the contract owner/admin can whitelist tokens.");
    } else if (error.message.includes("user rejected")) {
      console.error("   Transaction was rejected in wallet.");
    } else {
      console.error("   Error:", error.message);
    }
    
    process.exit(1);
  }
}

main()
  .then(() => process.exit(0))
  .catch((error) => {
    console.error(error);
    process.exit(1);
  });
