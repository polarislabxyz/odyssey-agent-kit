// Odyssey Agent Kit - Solana crypto tools for spending sessions
// Single-file plugin for OpenClaw

import { Keypair, PublicKey } from "@solana/web3.js";
import nacl from "tweetnacl";

export const id = "odyssey";

export function register(api: any) {
  const { Type } = api.runtime?.typebox ?? { Type: null };
  
  // Fallback schema if Type not available
  const makeSchema = (props: Record<string, any>) => 
    Type ? Type.Object(props) : { type: "object", properties: props, required: Object.keys(props) };

  // Generate keypair
  api.registerTool(
    {
      name: "odyssey_keygen",
      description: "Generate a new Ed25519 keypair for Odyssey session signing. Returns publicKey (base58) and secretKey (base64).",
      parameters: makeSchema({}),
      async execute() {
        const keypair = Keypair.generate();
        return {
          content: [{
            type: "text",
            text: JSON.stringify({
              publicKey: keypair.publicKey.toBase58(),
              secretKey: Buffer.from(keypair.secretKey).toString("base64"),
            }),
          }],
        };
      },
    },
    { optional: true }
  );

  // Sign message
  api.registerTool(
    {
      name: "odyssey_sign",
      description: "Sign a message with Ed25519 secret key. For session proofs use format: 'walletPubkey:sessionPubkey:timestamp' (colons, not pipes)",
      parameters: {
        type: "object",
        properties: {
          message: { type: "string", description: "Message to sign (UTF-8)" },
          secretKey: { type: "string", description: "Base64-encoded 64-byte secret key" },
        },
        required: ["message", "secretKey"],
      },
      async execute(_id: string, params: { message: string; secretKey: string }) {
        const secretKeyBytes = Uint8Array.from(Buffer.from(params.secretKey, "base64"));
        const messageBytes = Buffer.from(params.message, "utf-8");
        const signature = nacl.sign.detached(messageBytes, secretKeyBytes);
        return {
          content: [{
            type: "text",
            text: JSON.stringify({
              signature: Buffer.from(signature).toString("base64"),
              message: params.message,
            }),
          }],
        };
      },
    },
    { optional: true }
  );

  // Derive PDA
  api.registerTool(
    {
      name: "odyssey_derive_pda",
      description: "Derive a Program Derived Address. Seeds: ['vault', walletPubkey] or ['session', walletPubkey, sessionPubkey]",
      parameters: {
        type: "object",
        properties: {
          programId: { type: "string", description: "Program ID (Lazorkit: EBbWcecTarAWDuQVcxfwLedQv8YiCxJVbFzo48o5fkhi)" },
          seeds: { type: "array", items: { type: "string" }, description: "Seed strings (pubkeys as base58)" },
        },
        required: ["programId", "seeds"],
      },
      async execute(_id: string, params: { programId: string; seeds: string[] }) {
        const programPubkey = new PublicKey(params.programId);
        const seedBuffers = params.seeds.map((seed) => {
          try {
            return new PublicKey(seed).toBuffer();
          } catch {
            return Buffer.from(seed, "utf-8");
          }
        });
        const [pda, bump] = PublicKey.findProgramAddressSync(seedBuffers, programPubkey);
        return {
          content: [{
            type: "text",
            text: JSON.stringify({ pda: pda.toBase58(), bump }),
          }],
        };
      },
    },
    { optional: true }
  );

  // Timestamp helper
  api.registerTool(
    {
      name: "odyssey_timestamp",
      description: "Get current Unix timestamp in milliseconds for session proofs.",
      parameters: { type: "object", properties: {}, required: [] },
      async execute() {
        return {
          content: [{
            type: "text",
            text: JSON.stringify({ timestamp: Date.now() }),
          }],
        };
      },
    },
    { optional: true }
  );

  // Odyssey API helper (POST requests)
  api.registerTool(
    {
      name: "odyssey_api",
      description: `Make requests to the Odyssey API (localhost:3001 or ODYSSEY_API_URL).
      
Endpoints:
- POST /api/pairing/request — body: {code, agentId, agentName}
- GET /api/pairing/{requestId} — check status, returns {walletPubkey, authSecret} when approved
- POST /api/request-session — body: {agentId, agentName, walletPubkey, sessionPubkey, durationSeconds, signature, timestamp, authSecret, limits}
- GET /api/session-details/{requestId} — check session status
- POST /api/session/transfer — body: {walletPubkey, sessionPubkey, sessionSecretKey, destination, amountSol}
- POST /api/session/transfer-token — body: {walletPubkey, sessionPubkey, sessionSecretKey, destination, mint, amount}
- POST /api/session/sign-and-send — body: {transaction (base64), sessionSecretKey, sessionPubkey} — GENERIC: agent builds tx, API signs & sends

Pairing Security:
- authSecret is returned when pairing is approved (one-time retrieval)
- SAVE IT! Required for all session requests
- Proves you are the agent that was paired

V3 Spending Limits:
limits: [{ mint: "native"|pubkey, amount: number, decimals: number, symbol?: string }]
Example: limits: [{ mint: "native", amount: 0.1, decimals: 9, symbol: "SOL" }]

Token Transfers:
- mint: SPL token mint address (e.g. C329u8nMqgraHCRyYLtXSF6a8A6mWFH1Nb2kFWnbmPE1)
- amount: Amount in BASE UNITS (e.g. 100000000 for 100 USDC with 6 decimals)

Generic Sign & Send:
- Build any transaction using @solana/web3.js
- Serialize to base64
- API adds payer + session signatures and submits`,
      parameters: {
        type: "object",
        properties: {
          method: { type: "string", description: "HTTP method (GET or POST)" },
          endpoint: { type: "string", description: "API endpoint path" },
          body: { type: "object", description: "Request body for POST" },
        },
        required: ["endpoint"],
      },
      async execute(_id: string, params: { method?: string; endpoint: string; body?: any }) {
        const baseUrl = process.env.ODYSSEY_API_URL || "http://localhost:3001";
        const method = (params.method || "GET").toUpperCase();
        const url = baseUrl + params.endpoint;
        
        try {
          const options: RequestInit = {
            method,
            headers: { "Content-Type": "application/json" },
          };
          if (method === "POST" && params.body) {
            options.body = JSON.stringify(params.body);
          }
          
          const response = await fetch(url, options);
          const data = await response.json();
          
          return {
            content: [{
              type: "text",
              text: JSON.stringify({ status: response.status, data }),
            }],
          };
        } catch (error: any) {
          return {
            content: [{
              type: "text",
              text: JSON.stringify({ error: error.message }),
            }],
          };
        }
      },
    },
    { optional: true }
  );
}

export default register;
