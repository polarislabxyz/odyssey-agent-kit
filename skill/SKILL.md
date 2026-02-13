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
→ { status: "approved", walletPubkey: "Fxzf..." }
```

Save the `walletPubkey` — you'll need it for sessions.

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
    timestamp: 1707750000000
  }
})
→ { requestId: "uuid", status: "pending" }
```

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

---

## Quick Reference

### API Base URL
- Production: `https://dev.getodyssey.xyz`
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

// 4. Request session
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
    timestamp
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

## Security Notes

- **Never share session secretKey**
- Sessions auto-expire after approved duration
- Each session is bound to one wallet
- Human must approve every new session
- Transactions verified on-chain via session PDA
