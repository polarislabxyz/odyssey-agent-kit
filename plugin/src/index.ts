import { Type } from "@sinclair/typebox";
import { Keypair, PublicKey } from "@solana/web3.js";
import nacl from "tweetnacl";

export default function (api: any) {
  // Generate a new Ed25519 keypair for session signing
  api.registerTool(
    {
      name: "odyssey_keygen",
      description:
        "Generate a new Ed25519 keypair for Odyssey session signing. Returns publicKey (base58) and secretKey (base64). Store both securely - you need secretKey for signing.",
      parameters: Type.Object({}),
      async execute() {
        const keypair = Keypair.generate();
        return {
          content: [
            {
              type: "text",
              text: JSON.stringify({
                publicKey: keypair.publicKey.toBase58(),
                secretKey: Buffer.from(keypair.secretKey).toString("base64"),
              }),
            },
          ],
        };
      },
    },
    { optional: true }
  );

  // Sign an arbitrary message with a secret key
  api.registerTool(
    {
      name: "odyssey_sign",
      description:
        "Sign a message with an Ed25519 secret key. Use for session proofs (message format: 'walletPubkey|sessionPubkey|timestamp').",
      parameters: Type.Object({
        message: Type.String({ description: "Message to sign (UTF-8 string)" }),
        secretKey: Type.String({
          description: "Base64-encoded 64-byte secret key from odyssey_keygen",
        }),
      }),
      async execute(_id: string, params: { message: string; secretKey: string }) {
        const secretKeyBytes = Uint8Array.from(
          Buffer.from(params.secretKey, "base64")
        );
        const messageBytes = Buffer.from(params.message, "utf-8");
        const signature = nacl.sign.detached(messageBytes, secretKeyBytes);
        return {
          content: [
            {
              type: "text",
              text: JSON.stringify({
                signature: Buffer.from(signature).toString("base64"),
                message: params.message,
              }),
            },
          ],
        };
      },
    },
    { optional: true }
  );

  // Derive a PDA (Program Derived Address)
  api.registerTool(
    {
      name: "odyssey_derive_pda",
      description:
        "Derive a Program Derived Address (PDA) for Lazorkit. Common seeds: ['vault', walletPubkey] for vault PDA, ['session', walletPubkey, sessionPubkey] for session PDA.",
      parameters: Type.Object({
        programId: Type.String({
          description:
            "Program ID (base58). Lazorkit: EBbWcecTarAWDuQVcxfwLedQv8YiCxJVbFzo48o5fkhi",
        }),
        seeds: Type.Array(Type.String(), {
          description:
            "Array of seed strings. Pubkeys should be base58-encoded.",
        }),
      }),
      async execute(
        _id: string,
        params: { programId: string; seeds: string[] }
      ) {
        const programPubkey = new PublicKey(params.programId);
        const seedBuffers = params.seeds.map((seed) => {
          // Try to parse as pubkey first
          try {
            return new PublicKey(seed).toBuffer();
          } catch {
            // Otherwise treat as string
            return Buffer.from(seed, "utf-8");
          }
        });
        const [pda, bump] = PublicKey.findProgramAddressSync(
          seedBuffers,
          programPubkey
        );
        return {
          content: [
            {
              type: "text",
              text: JSON.stringify({
                pda: pda.toBase58(),
                bump,
              }),
            },
          ],
        };
      },
    },
    { optional: true }
  );

  // Verify a signature
  api.registerTool(
    {
      name: "odyssey_verify",
      description: "Verify an Ed25519 signature against a message and public key.",
      parameters: Type.Object({
        message: Type.String({ description: "Original message (UTF-8 string)" }),
        signature: Type.String({ description: "Base64-encoded signature" }),
        publicKey: Type.String({ description: "Base58-encoded public key" }),
      }),
      async execute(
        _id: string,
        params: { message: string; signature: string; publicKey: string }
      ) {
        const messageBytes = Buffer.from(params.message, "utf-8");
        const signatureBytes = Uint8Array.from(
          Buffer.from(params.signature, "base64")
        );
        const pubkeyBytes = new PublicKey(params.publicKey).toBytes();
        const valid = nacl.sign.detached.verify(
          messageBytes,
          signatureBytes,
          pubkeyBytes
        );
        return {
          content: [
            {
              type: "text",
              text: JSON.stringify({ valid }),
            },
          ],
        };
      },
    },
    { optional: true }
  );

  // Get current timestamp (useful for session proofs)
  api.registerTool(
    {
      name: "odyssey_timestamp",
      description:
        "Get current Unix timestamp in milliseconds. Use this for session proof messages.",
      parameters: Type.Object({}),
      async execute() {
        return {
          content: [
            {
              type: "text",
              text: JSON.stringify({ timestamp: Date.now() }),
            },
          ],
        };
      },
    },
    { optional: true }
  );
}
