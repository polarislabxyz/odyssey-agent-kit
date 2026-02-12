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
      description: "Sign a message with Ed25519 secret key. For session proofs use format: 'walletPubkey|sessionPubkey|timestamp'",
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
}

export default register;
