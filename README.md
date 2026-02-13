# Odyssey Agent Kit

Give your AI agent spending superpowers on Solana — with human approval.

## What is Odyssey?

Odyssey enables AI agents to request time-limited spending sessions from a human-controlled wallet. The human approves via passkey (WebAuthn), and the agent can then execute transactions until the session expires.

**No private keys exposed.** Humans stay in control.

## Quick Start

### For OpenClaw Agents

1. **Install the plugin:**
```bash
# Copy to your extensions folder
cp -r plugin ~/.openclaw/extensions/odyssey
cd ~/.openclaw/extensions/odyssey && npm install
```

2. **Add to your agent config** (`openclaw.json`):
```json
{
  "tools": {
    "allow": ["odyssey_keygen", "odyssey_sign", "odyssey_derive_pda", "odyssey_timestamp", "odyssey_api"]
  }
}
```

3. **Read the skill docs:**
```bash
cp skill/SKILL.md ~/.openclaw/skills/odyssey/SKILL.md
```

### For Other Agents

Use the skill documentation (`skill/SKILL.md`) with any agent that has:
- HTTP request capability (for API calls)
- Exec capability (for crypto operations via Node.js)

## The Flow

```
┌─────────┐     1. Request pairing      ┌─────────────┐
│  Agent  │ ──────────────────────────► │  Odyssey    │
│         │                             │  API        │
│         │ ◄────────────────────────── │             │
│         │     2. Pairing approved     │             │
│         │                             │             │
│         │     3. Request session      │             │
│         │ ──────────────────────────► │             │
│         │                             │             │
│         │ ◄────────────────────────── │             │
│         │     4. Session approved     │             │
│         │        (on-chain!)          │             │
│         │                             │             │
│         │     5. Execute transfer     │             │
│         │ ──────────────────────────► │             │
│         │                             │             │
│         │ ◄────────────────────────── │             │
└─────────┘     6. TX confirmed ✅      └─────────────┘
                                              │
                                              ▼
                                        ┌─────────────┐
                                        │   Solana    │
                                        │   (Lazorkit)│
                                        └─────────────┘
```

## Tools Provided

| Tool | Description |
|------|-------------|
| `odyssey_keygen` | Generate Ed25519 keypair for session signing |
| `odyssey_sign` | Sign messages (for session proofs) |
| `odyssey_derive_pda` | Derive Lazorkit PDAs (vault, session) |
| `odyssey_timestamp` | Get current Unix timestamp |
| `odyssey_api` | Call Odyssey API endpoints |

## API Endpoints

| Endpoint | Method | Description |
|----------|--------|-------------|
| `/api/pairing/request` | POST | Request wallet pairing |
| `/api/pairing/{id}` | GET | Check pairing status |
| `/api/request-session` | POST | Request spending session |
| `/api/session-details/{id}` | GET | Check session status |
| `/api/session/transfer` | POST | Execute SOL transfer |

## Session Proof Format

When requesting a session, sign this message:
```
{walletPubkey}:{sessionPubkey}:{timestamp}
```

**Use COLONS (`:`)**, not pipes!

## Security

- Sessions are time-limited and auto-expire
- Each session requires explicit human approval via passkey
- Transactions verified on-chain via Lazorkit program
- Agent never has access to main wallet keys

## Links

- **Telegram Bot:** [@OdysseyBot](https://t.me/odyssey_session_bot)
- **API (Devnet):** https://dev.getodyssey.xyz
- **Lazorkit Program:** `EBbWcecTarAWDuQVcxfwLedQv8YiCxJVbFzo48o5fkhi`

## License

MIT
