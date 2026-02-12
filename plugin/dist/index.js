"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.default = default_1;
const typebox_1 = require("@sinclair/typebox");
const web3_js_1 = require("@solana/web3.js");
const tweetnacl_1 = __importDefault(require("tweetnacl"));
function default_1(api) {
    // Generate a new Ed25519 keypair for session signing
    api.registerTool({
        name: "odyssey_keygen",
        description: "Generate a new Ed25519 keypair for Odyssey session signing. Returns publicKey (base58) and secretKey (base64). Store both securely - you need secretKey for signing.",
        parameters: typebox_1.Type.Object({}),
        async execute() {
            const keypair = web3_js_1.Keypair.generate();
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
    }, { optional: true });
    // Sign an arbitrary message with a secret key
    api.registerTool({
        name: "odyssey_sign",
        description: "Sign a message with an Ed25519 secret key. Use for session proofs (message format: 'walletPubkey|sessionPubkey|timestamp').",
        parameters: typebox_1.Type.Object({
            message: typebox_1.Type.String({ description: "Message to sign (UTF-8 string)" }),
            secretKey: typebox_1.Type.String({
                description: "Base64-encoded 64-byte secret key from odyssey_keygen",
            }),
        }),
        async execute(_id, params) {
            const secretKeyBytes = Uint8Array.from(Buffer.from(params.secretKey, "base64"));
            const messageBytes = Buffer.from(params.message, "utf-8");
            const signature = tweetnacl_1.default.sign.detached(messageBytes, secretKeyBytes);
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
    }, { optional: true });
    // Derive a PDA (Program Derived Address)
    api.registerTool({
        name: "odyssey_derive_pda",
        description: "Derive a Program Derived Address (PDA) for Lazorkit. Common seeds: ['vault', walletPubkey] for vault PDA, ['session', walletPubkey, sessionPubkey] for session PDA.",
        parameters: typebox_1.Type.Object({
            programId: typebox_1.Type.String({
                description: "Program ID (base58). Lazorkit: EBbWcecTarAWDuQVcxfwLedQv8YiCxJVbFzo48o5fkhi",
            }),
            seeds: typebox_1.Type.Array(typebox_1.Type.String(), {
                description: "Array of seed strings. Pubkeys should be base58-encoded.",
            }),
        }),
        async execute(_id, params) {
            const programPubkey = new web3_js_1.PublicKey(params.programId);
            const seedBuffers = params.seeds.map((seed) => {
                // Try to parse as pubkey first
                try {
                    return new web3_js_1.PublicKey(seed).toBuffer();
                }
                catch {
                    // Otherwise treat as string
                    return Buffer.from(seed, "utf-8");
                }
            });
            const [pda, bump] = web3_js_1.PublicKey.findProgramAddressSync(seedBuffers, programPubkey);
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
    }, { optional: true });
    // Verify a signature
    api.registerTool({
        name: "odyssey_verify",
        description: "Verify an Ed25519 signature against a message and public key.",
        parameters: typebox_1.Type.Object({
            message: typebox_1.Type.String({ description: "Original message (UTF-8 string)" }),
            signature: typebox_1.Type.String({ description: "Base64-encoded signature" }),
            publicKey: typebox_1.Type.String({ description: "Base58-encoded public key" }),
        }),
        async execute(_id, params) {
            const messageBytes = Buffer.from(params.message, "utf-8");
            const signatureBytes = Uint8Array.from(Buffer.from(params.signature, "base64"));
            const pubkeyBytes = new web3_js_1.PublicKey(params.publicKey).toBytes();
            const valid = tweetnacl_1.default.sign.detached.verify(messageBytes, signatureBytes, pubkeyBytes);
            return {
                content: [
                    {
                        type: "text",
                        text: JSON.stringify({ valid }),
                    },
                ],
            };
        },
    }, { optional: true });
    // Get current timestamp (useful for session proofs)
    api.registerTool({
        name: "odyssey_timestamp",
        description: "Get current Unix timestamp in milliseconds. Use this for session proof messages.",
        parameters: typebox_1.Type.Object({}),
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
    }, { optional: true });
}
