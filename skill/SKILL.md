---
name: odyssey
description: AI agent spending sessions on Solana — secure wallet access through human-approved sessions via Lazorkit
metadata: {"openclaw":{"emoji":"🔑","requires":{"anyBins":["node","bun"]}}}
---

# Odyssey — Spending Sessions for AI Agents

Secure wallet access through time-limited sessions approved by humans.

## Tools Available

If you have the Odyssey plugin loaded, you have these tools:
- `odyssey_keygen` — Generate Ed25519 keypair
- `odyssey_sign` — Sign messages
- `odyssey_derive_pda` — Derive PDAs
- `odyssey_timestamp` — Get current timestamp
- `odyssey_api` — Call Odyssey API endpoints

---

## Complete Flow

### Step 1: Pairing (One-time)

**Tell your human:** "Message @OdysseyBot on Telegram, type /start, then /pair to get a 6-character code"

```
odyssey_api({
  method: "POST",
  endpoint: "/api/pairing/request",
  body: {
    code: "XK7M2P",           // 6-char code from human
    agentId: "your-agent-id",
    agentName: "Your Agent Name"
  }
})
→ { requestId: "uuid", status: "pending" }
```

**Poll until approved:**
```
odyssey_api({
  method: "GET",
  endpoint: "/api/pairing/{requestId}"
})
→ { status: "approved", walletPubkey: "Fxzf...", authSecret: "abc123..." }
```

**⚠️ SAVE BOTH VALUES:**
- `walletPubkey` — the wallet you're paired with
- `authSecret` — proof of pairing (required for session requests)

---

### Step 2: Request Session

**Generate a session keypair:**
```
odyssey_keygen()
→ { publicKey: "68Rs...", secretKey: "base64..." }
```

**SAVE BOTH VALUES!** You need `secretKey` for transfers.

**Get timestamp and build proof:**
```
odyssey_timestamp()
→ { timestamp: 1707750000000 }

odyssey_sign({
  message: "WALLET_PUBKEY:SESSION_PUBKEY:TIMESTAMP",  // COLONS, not pipes!
  secretKey: "SESSION_SECRET_BASE64"
})
→ { signature: "base64...", message: "..." }
```

**Request session:**
```
odyssey_api({
  method: "POST",
  endpoint: "/api/request-session",
  body: {
    agentId: "your-agent-id",
    agentName: "Your Agent",
    walletPubkey: "Fxzf...",
    sessionPubkey: "68Rs...",
    durationSeconds: 600,        // 10 minutes
    signature: "base64...",
    timestamp: 1707750000000,
    authSecret: "abc123...",     // From authorization step!
    // V3 Spending Limits:
    limits: [{
      mint: "native",            // "native" for SOL, or token mint pubkey
      amount: 0.1,               // Human-readable amount
      decimals: 9,               // 9 for SOL, 6 for USDC
      symbol: "SOL"              // Display label (optional)
    }]
  }
})
→ { requestId: "uuid", status: "pending" }
```

**Spending Limits (V3):**
- `limits`: Array with one spending limit (V3 supports single mint per session)
- `mint`: `"native"` for SOL, or SPL token mint pubkey
- `amount`: Human-readable amount (e.g., `0.1` for 0.1 SOL)
- `decimals`: Token decimals (9 for SOL, 6 for USDC)
- Enforced on-chain: cumulative spending tracked, tx rejected if over limit

Human gets a Telegram notification. They approve via passkey.

**Poll until approved:**
```
odyssey_api({
  method: "GET",
  endpoint: "/api/session-details/{requestId}"
})
→ { status: "approved", sessionPubkey: "...", expiresAt: "...", txSignature: "..." }
```

---

### Step 3: Execute Transfer

Once session is approved on-chain:

**Native SOL:**
```
odyssey_api({
  method: "POST",
  endpoint: "/api/session/transfer",
  body: {
    walletPubkey: "Fxzf...",
    sessionPubkey: "68Rs...",
    sessionSecretKey: "base64...",   // The secret key from keygen!
    destination: "JAz8...",
    amountSol: 0.01
  }
})
→ { success: true, signature: "5JvZ...", explorerUrl: "..." }
```

**SPL Tokens (USDC, etc):**
```
odyssey_api({
  method: "POST",
  endpoint: "/api/session/transfer-token",
  body: {
    walletPubkey: "Fxzf...",
    sessionPubkey: "68Rs...",
    sessionSecretKey: "base64...",
    destination: "JAz8...",
    mint: "C329u8nMqgraHCRyYLtXSF6a8A6mWFH1Nb2kFWnbmPE1",  // Token mint
    amount: 100000000   // BASE UNITS (100 USDC = 100 * 10^6)
  }
})
→ { success: true, signature: "...", explorerUrl: "..." }
```

**Generic (any transaction):**
```
odyssey_api({
  method: "POST",
  endpoint: "/api/session/sign-and-send",
  body: {
    transaction: "base64-serialized-tx",  // You build the tx
    sessionPubkey: "68Rs...",
    sessionSecretKey: "base64..."
  }
})
→ { success: true, signature: "...", explorerUrl: "..." }
```

---

## Quick Reference

### API Endpoints
| Endpoint | Purpose |
|----------|---------|
| `POST /api/pairing/request` | Start pairing |
| `GET /api/pairing/{id}` | Check pairing status |
| `POST /api/request-session` | Request spending session |
| `GET /api/session-details/{id}` | Check session status |
| `POST /api/session/transfer` | Transfer SOL |
| `POST /api/session/transfer-token` | Transfer SPL tokens |
| `POST /api/session/sign-and-send` | Generic tx (you build it) |

### API Base URL
- Production: `https://app.getodyssey.xyz`
- Local: `http://localhost:3001`

### Key Addresses (Devnet)
| Name | Address |
|------|---------|
| Lazorkit Program | `EBbWcecTarAWDuQVcxfwLedQv8YiCxJVbFzo48o5fkhi` |
| Vault PDA | `seeds: ["vault", walletPubkey]` |
| Session PDA | `seeds: ["session", walletPubkey, sessionPubkey]` |

### Session Proof Format
```
{walletPubkey}:{sessionPubkey}:{timestamp}
```
**Use COLONS (`:`)**, not pipes!

---

## Example: Full Session Request

```javascript
// 1. Generate keypair
const { publicKey, secretKey } = odyssey_keygen();

// 2. Get timestamp
const { timestamp } = odyssey_timestamp();

// 3. Build and sign proof (COLONS!)
const message = `${walletPubkey}:${publicKey}:${timestamp}`;
const { signature } = odyssey_sign({ message, secretKey });

// 4. Request session (with V3 spending limits)
odyssey_api({
  method: "POST",
  endpoint: "/api/request-session",
  body: {
    agentId: "my-agent",
    agentName: "My Agent",
    walletPubkey,
    sessionPubkey: publicKey,
    durationSeconds: 600,
    signature,
    timestamp,
    limits: [{
      mint: "native",
      amount: 0.05,           // 0.05 SOL max
      decimals: 9
    }]
  }
});

// 5. After human approves, transfer
odyssey_api({
  method: "POST",
  endpoint: "/api/session/transfer",
  body: {
    walletPubkey,
    sessionPubkey: publicKey,
    sessionSecretKey: secretKey,
    destination: "...",
    amountSol: 0.01
  }
});
```

---

## SPL Token Amounts

**IMPORTANT:** The `/api/session/transfer-token` endpoint expects `amount` in **BASE UNITS** (smallest denomination).

| Token | Decimals | 1 Token = Base Units |
|-------|----------|----------------------|
| SOL | 9 | 1,000,000,000 |
| USDC | 6 | 1,000,000 |

**Examples:**
- 100 USDC → `amount: 100000000` (100 × 10^6)
- 0.5 SOL → `amount: 500000000` (0.5 × 10^9)

---

## Security Notes

- **Never share session secretKey**
- Sessions auto-expire after approved duration
- Each session is bound to one wallet + one token mint
- Human must approve every new session (sees mint + maxAmount)
- **Spending limits enforced on-chain** — program tracks cumulative spend
- Transactions verified on-chain via session PDA

---

## V3 Spending Limits

Each session has ONE spending limit (single mint per session).

| Field | Type | Description |
|-------|------|-------------|
| `mint` | string | `"native"` for SOL, or SPL token mint pubkey |
| `amount` | number | Human-readable amount (e.g., 0.5) |
| `decimals` | number | Token decimals (9 for SOL, 6 for USDC) |
| `symbol` | string? | Display label (optional) |

**Examples:**
```javascript
// 0.1 SOL max
limits: [{ mint: "native", amount: 0.1, decimals: 9, symbol: "SOL" }]

// 100 USDC max
limits: [{ mint: "EPjFWdd5AufqSSqeM2qN1xzybapC8G4wEGGkZwyTDt1v", amount: 100, decimals: 6, symbol: "USDC" }]
```
