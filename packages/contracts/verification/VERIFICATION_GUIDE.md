# BaseScan Contract Verification Guide

## Compiler Settings (IMPORTANT - must match exactly)
- **Compiler Version**: `v0.8.20+commit.a1b79de6`
- **Optimization**: Enabled
- **Optimizer Runs**: 200
- **EVM Version**: Paris
- **Via IR**: Yes (check "Via IR" option if available)

---

## Contract 1: TournamentVault
- **Address**: `0x9dd36e2162e8e1f7212be2185e4a2f077ff35c65`
- **Contract Name**: `TournamentVault`
- **Source File**: Use `verification/TournamentVault.flat.sol`
- **Constructor Arguments**: NONE (no arguments)
- **License**: MIT

---

## Contract 2: SwissTournament  
- **Address**: `0xb156279568e87c9e45da215493d3cb74a7b7c778`
- **Contract Name**: `SwissTournament`
- **Source File**: Use `verification/SwissTournament.flat.sol`
- **Constructor Arguments**: NONE (no arguments)
- **License**: MIT

---

## Contract 3: SingleEliminationTournament
- **Address**: `0x6c7f27eb0d86fcc905c957eb734cfb77561ba5e5`
- **Contract Name**: `SingleEliminationTournament`
- **Source File**: Use `verification/SingleElim.flat.sol`
- **Constructor Arguments**: NONE (no arguments)
- **License**: MIT

---

## Contract 4: TournamentGame
- **Address**: `0xa626dcc26e0740d06121db2134ed1615e8d33438`
- **Contract Name**: `TournamentGame`
- **Source File**: Use `verification/TournamentGame.flat.sol`
- **Constructor Arguments (ABI-encoded)**:
```
0x000000000000000000000000e8d04d8645f74445f73c07e5a0fbc30b82b7c6630000000000000000000000003e91068e0b74960575c29fde3af7ca26626327fe000000000000000000000000e8d04d8645f74445f73c07e5a0fbc30b82b7c663
```
- **Constructor Args (decoded)**:
  - `_admin`: `0xE8D04D8645f74445F73c07E5a0fBC30B82b7c663`
  - `_signer`: `0x3E91068E0B74960575c29fDe3af7cA26626327Fe`
  - `_feeCollector`: `0xE8D04D8645f74445F73c07E5a0fBC30B82b7c663`
- **License**: MIT

---

## Contract 5: TournamentFactory
- **Address**: `0xfa63cac0ab20420faf5f810046264cff587cdd9c`
- **Contract Name**: `TournamentFactory`
- **Source File**: Use `verification/TournamentFactory.flat.sol`
- **Constructor Arguments (ABI-encoded)**:
```
000000000000000000000000b156279568e87c9e45da215493d3cb74a7b7c7780000000000000000000000006c7f27eb0d86fcc905c957eb734cfb77561ba5e50000000000000000000000009dd36e2162e8e1f7212be2185e4a2f077ff35c65000000000000000000000000036cbd53842c5426634e7929541ec2318f3dcf7e000000000000000000000000e8d04d8645f74445f73c07e5a0fbc30b82b7c663000000000000000000000000a626dcc26e0740d06121db2134ed1615e8d33438
```
- **Constructor Args (decoded)**:
  - `_swissImpl`: `0xb156279568e87c9e45da215493d3cb74a7b7c778`
  - `_elimImpl`: `0x6c7f27eb0d86fcc905c957eb734cfb77561ba5e5`
  - `_vaultImpl`: `0x9dd36e2162e8e1f7212be2185e4a2f077ff35c65`
  - `_paymentToken`: `0x036CbD53842c5426634e7929541eC2318f3dCF7e` (Base Sepolia USDC)
  - `_feeCollector`: `0xE8D04D8645f74445F73c07E5a0fBC30B82b7c663`
  - `_gameContract`: `0xa626dcc26e0740d06121db2134ed1615e8d33438`
- **License**: MIT

---

## Verification Steps on BaseScan

1. Go to: `https://sepolia.basescan.org/address/{CONTRACT_ADDRESS}#code`
2. Click **"Verify and Publish"**
3. Select:
   - Compiler Type: **Solidity (Single file)**
   - Compiler Version: **v0.8.20+commit.a1b79de6**
   - Open Source License: **MIT**
4. Paste the flattened source code from the appropriate `.flat.sol` file
5. Enable **Optimization**: Yes, with **200** runs
6. For contracts with constructor args, paste the ABI-encoded args
7. Click **Verify and Publish**

---

## Alternative: Use Solidity (Standard JSON) if single file fails

If "Via IR" compilation causes issues with single file verification:
1. Choose **Solidity (Standard-Json-Input)**
2. Run: `npx hardhat compile --force`
3. Find JSON in: `artifacts/build-info/*.json`
4. Upload the `input` section from that JSON file
