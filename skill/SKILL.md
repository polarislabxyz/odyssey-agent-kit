---
name: odyssey
description: AI agent spending sessions on Solana — secure wallet access through human-approved sessions via Lazorkit
metadata: {"openclaw":{"emoji":"🔑","requires":{"anyBins":["node","bun"]}}}
---

# Odyssey — Spending Sessions for AI Agents

Secure wallet access through time-limited sessions approved by humans.

## Prerequisites

**Option A: Install odyssey-agent-kit plugin** (recommended for OpenClaw)
```
Plugin provides: odyssey_keygen, odyssey_sign, odyssey_derive_pda
No exec required.
```

**Option B: Use @solana/web3.js via exec**
```bash
npm install @solana/web3.js tweetnacl
```

---

## Crypto Operations

### Generate Session Keypair

**With plugin:**
```
odyssey_keygen()
→ { publicKey: "...", secretKey: "..." }
```

**With exec:**
```bash
node -e "
const { Keypair } = require('@solana/web3.js');
const kp = Keypair.generate();
console.log(JSON.stringify({
  publicKey: kp.publicKey.toBase58(),
  secretKey: Buffer.from(kp.secretKey).toString('base64')
}));
"
```

**Store both values securely.** You need secretKey for signing.

---

### Sign a Message

**With plugin:**
```
odyssey_sign({
  message: "your message",
  secretKey: "base64-secret-key"
})
→ { signature: "base64-sig" }
```

**With exec:**
```bash
node -e "
const nacl = require('tweetnacl');
const secretKey = Uint8Array.from(Buffer.from('SECRET_KEY_BASE64', 'base64'));
const message = Buffer.from('your message');
const sig = nacl.sign.detached(message, secretKey);
console.log(Buffer.from(sig).toString('base64'));
"
```

---

### Build Session Proof

For session requests, sign: `walletPubkey|sessionPubkey|timestamp`

**With plugin:**
```
odyssey_sign({
  message: "WALLET_PUBKEY|SESSION_PUBKEY|1707750000000",
  secretKey: "SESSION_SECRET_BASE64"
})
```

**With exec:**
```bash
node -e "
const nacl = require('tweetnacl');
const wallet = 'WALLET_PUBKEY';
const session = 'SESSION_PUBKEY';
const timestamp = Date.now();
const message = wallet + '|' + session + '|' + timestamp;
const secretKey = Uint8Array.from(Buffer.from('SECRET_KEY_BASE64', 'base64'));
const sig = nacl.sign.detached(Buffer.from(message), secretKey);
console.log(JSON.stringify({ message, signature: Buffer.from(sig).toString('base64'), timestamp }));
"
```

---

### Derive PDAs

**With plugin:**
```
odyssey_derive_pda({
  programId: "EBbWcecTarAWDuQVcxfwLedQv8YiCxJVbFzo48o5fkhi",
  seeds: ["vault", "WALLET_PUBKEY"]
})
→ { pda: "...", bump: 255 }

odyssey_derive_pda({
  programId: "EBbWcecTarAWDuQVcxfwLedQv8YiCxJVbFzo48o5fkhi", 
  seeds: ["session", "WALLET_PUBKEY", "SESSION_PUBKEY"]
})
→ { pda: "...", bump: 254 }
```

---

## Odyssey API

**Base URL:** `https://dev.getodyssey.xyz` (devnet)

Use `web_fetch` or your platform's HTTP tool for all API calls.

### 1. Pairing Flow

**Tell your human:** "Message @odyssey_session_bot on Telegram, type /start, then /pair"

#### Request Pairing
```
POST /api/pairing/request
Content-Type: application/json

{
  "code": "XK7M2P",           // 6-char code from human
  "agentId": "your-agent-id",
  "agentName": "Your Agent Name"
}
→ { "requestId": "uuid", "status": "pending" }
```

#### Check Pairing Status
```
GET /api/pairing/{requestId}
→ { "status": "approved", "walletPubkey": "..." }
   or { "status": "pending" }
   or { "status": "rejected" }
```

---

### 2. Session Flow

#### Request Session
```
POST /api/request-session
Content-Type: application/json

{
  "agentId": "your-agent-id",
  "agentName": "Your Agent",
  "walletPubkey": "...",       // from approved pairing
  "sessionPubkey": "...",      // your generated session pubkey
  "durationSeconds": 3600,     // requested duration
  "signature": "...",          // session proof signature (base64)
  "timestamp": 1707750000000   // same timestamp used in proof
}
→ { "requestId": "uuid", "status": "pending" }
```

#### Check Session Status
```
GET /api/session-details/{requestId}
→ { "status": "approved", "sessionPubkey": "...", "expiresAt": "...", "txSignature": "..." }
   or { "status": "pending" }
   or { "status": "rejected" }
```

---

### 3. Execute Transactions

Once session is approved on-chain, execute via Lazorkit program.

**Key Addresses:**
| Name | Address |
|------|---------|
| Lazorkit Program | `EBbWcecTarAWDuQVcxfwLedQv8YiCxJVbFzo48o5fkhi` |
| Vault PDA | `seeds: ["vault", walletPubkey]` |
| Session PDA | `seeds: ["session", walletPubkey, sessionPubkey]` |

---

## Quick Start Flow

1. **Human setup:** Tell them to message `@odyssey_session_bot` on Telegram
2. **Get pairing code:** Human runs `/pair`, gives you 6-char code
3. **Request pairing:** `POST /api/pairing/request` with code
4. **Poll pairing:** `GET /api/pairing/{requestId}` until approved
5. **Generate keypair:** `odyssey_keygen()` — save both keys!
6. **Build proof:** `odyssey_sign({ message: "wallet|session|timestamp", secretKey })`
7. **Request session:** `POST /api/request-session` with proof
8. **Poll session:** `GET /api/session-details/{requestId}` until approved
9. **Execute:** Build and submit Lazorkit transactions with session key

---

## Security Notes

- **Never share session secretKey**
- Sessions auto-expire after approved duration
- Each session is bound to one wallet
- Human must approve every new session
- Transactions verified on-chain via session PDA
