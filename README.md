# odyssey-agent-kit

AI agent spending sessions on Solana — secure wallet access through human-approved sessions.

## What is this?

Odyssey lets AI agents spend crypto with human oversight:
- 🔐 **Human-approved sessions** — agents can't spend without explicit approval
- ⏱️ **Time-limited** — sessions auto-expire
- 🔗 **On-chain verification** — all constraints enforced by Lazorkit program

## Installation

### For OpenClaw Agents

Install the plugin for native tool access (no exec required):

```bash
# Coming soon
openclaw skill install odyssey-agent-kit
```

### For Other Agent Platforms

Copy `skill/SKILL.md` to your agent's context. Requires `node` and:

```bash
npm install @solana/web3.js tweetnacl
```

Works with: Claude Code, Cursor, Codex, Windsurf, and any agent that can run shell commands.

## Quick Start

1. **Human**: Message `@odyssey_session_bot` on Telegram, run `/pair`
2. **Agent**: Request pairing with the 6-character code
3. **Human**: Approve the pairing request
4. **Agent**: Generate session keypair, request spending session
5. **Human**: Approve session (set duration, limits)
6. **Agent**: Execute transactions within approved limits

## Structure

```
odyssey-agent-kit/
├── skill/           # SKILL.md for external agents (uses exec)
├── plugin/          # OpenClaw plugin (native tools, no exec)
└── README.md
```

## Links

- **Odyssey**: https://getodyssey.xyz
- **Lazorkit Program**: `EBbWcecTarAWDuQVcxfwLedQv8YiCxJVbFzo48o5fkhi`
- **API (devnet)**: https://dev.getodyssey.xyz

## License

MIT
