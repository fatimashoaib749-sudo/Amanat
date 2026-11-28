# Setting up Avalanche Fuji wallets

Fuji is Avalanche's test network. Its AVAX is free and has no value, so nothing here costs real money. You do these steps yourself: the wallets and their keys belong to you, and they should never be created by, or shared with, anyone else.

## 1. Install a wallet

Install **Core** (core.app) or **MetaMask** as a browser extension. Write the recovery phrase on paper and keep it offline.

## 2. Create the demo accounts

The Phase 1 demo needs five accounts. You can make them all inside one wallet with "Add account".

| Account | Used for |
|---|---|
| Deployer / admin | Deploys the contract; approves organisations |
| Organisation | Creates the demo campaigns and submits proof |
| Donor A | Donates and votes |
| Donor B | Donates and votes. With two donors you can demonstrate a freeze. |
| Destination | Receives milestone payments, for example the ration shop |

## 3. Switch to Fuji

The Amanat app can do this for you. On `/connect`, choose **Connect MetaMask**: the app requests account access, checks the current chain, and calls `wallet_switchEthereumChain`. If MetaMask does not know Fuji, it calls `wallet_addEthereumChain` with the exact values from `shared/index.js`.

To add it manually:

- **Core:** Settings → Advanced → turn on **Testnet mode**.
- **MetaMask:** add a network with these details:
  - Network name: Avalanche Fuji testnet
  - RPC URL: `https://api.avax-test.network/ext/bc/C/rpc`
  - Chain ID: `43113` (`0xa869`)
  - Currency: AVAX
  - Explorer: `https://testnet.snowtrace.io`

The connected address is shown on `/connect` and in the portal footer. It uses the wallet only as donor identity: the app never asks for a private key and does not sign or send a transaction yet.

## 4. Get test AVAX

Open the Core testnet faucet at `https://core.app/tools/testnet-faucet/` and request AVAX for the **deployer**, **Donor A** and **Donor B**. The faucet may ask you to complete a check, or to enter a coupon code from the hackathon organisers. Two AVAX each is plenty.

## 5. Give Hardhat the deployer key, encrypted

Only the deployer's key is needed, and only for deploying. Store it in Hardhat's encrypted keystore so it is never written in a file in this project:

```powershell
cd contracts
npx hardhat keystore set FUJI_PRIVATE_KEY
```

Paste the deployer account's private key when asked, then choose a password for the keystore. To export the key, use Core (Account → View private key) or MetaMask (Account details → Show private key).

**Never** paste a private key into chat, a commit, a `.env` file that might be shared, or any website. A key from these test accounts must never be used for real funds.

## 6. Check it worked

```powershell
cd contracts
npx hardhat keystore list
```

You should see `FUJI_PRIVATE_KEY` in the list. The deploy script added in Phase 1 uses it automatically.
