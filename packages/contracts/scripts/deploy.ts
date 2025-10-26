import { ethers } from "hardhat";
import * as dotenv from "dotenv";

dotenv.config();

async function main() {
  const [deployer] = await ethers.getSigners();

  console.log("Deploying contracts with account:", deployer.address);
  console.log("Account balance:", (await ethers.provider.getBalance(deployer.address)).toString());

  // Get environment variables
  const USDC_ADDRESS = process.env.USDC_ADDRESS_SEPOLIA || process.env.USDC_ADDRESS_MAINNET;
  const FEE_WALLET = process.env.FEE_WALLET;
  const SIGNATURE_PRIVATE_KEY = process.env.SIGNATURE_PRIVATE_KEY;

  if (!USDC_ADDRESS) {
    throw new Error("USDC_ADDRESS not set in environment variables");
  }

  if (!FEE_WALLET) {
    throw new Error("FEE_WALLET not set in environment variables");
  }

  if (!SIGNATURE_PRIVATE_KEY) {
    throw new Error("SIGNATURE_PRIVATE_KEY not set in environment variables");
  }

  // Derive authorized signer address from private key
  const signerWallet = new ethers.Wallet(SIGNATURE_PRIVATE_KEY);
  const authorizedSigner = signerWallet.address;

  console.log("\nDeployment Parameters:");
  console.log("- USDC Address:", USDC_ADDRESS);
  console.log("- Fee Recipient:", FEE_WALLET);
  console.log("- Authorized Signer:", authorizedSigner);

  // Deploy CheckersEscrow
  console.log("\nDeploying CheckersEscrow...");
  const CheckersEscrow = await ethers.getContractFactory("CheckersEscrow");
  const escrow = await CheckersEscrow.deploy(
    USDC_ADDRESS,
    FEE_WALLET,
    authorizedSigner
  );

  await escrow.waitForDeployment();
  const escrowAddress = await escrow.getAddress();

  console.log("\n✅ CheckersEscrow deployed to:", escrowAddress);

  // Output configuration for .env files
  console.log("\n📋 Add these to your .env files:");
  console.log("─────────────────────────────────────");
  console.log(`CHECKERS_ESCROW_ADDRESS=${escrowAddress}`);
  console.log(`NEXT_PUBLIC_CHECKERS_ESCROW_ADDRESS=${escrowAddress}`);
  console.log("─────────────────────────────────────");

  // Wait for block confirmations before verification
  console.log("\nWaiting for block confirmations...");
  await escrow.deploymentTransaction()?.wait(5);

  console.log("\n🔍 To verify on Basescan, run:");
  console.log(`npx hardhat verify --network ${(await ethers.provider.getNetwork()).name} ${escrowAddress} ${USDC_ADDRESS} ${FEE_WALLET} ${authorizedSigner}`);
}

main()
  .then(() => process.exit(0))
  .catch((error) => {
    console.error(error);
    process.exit(1);
  });
