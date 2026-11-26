// Protocol constants — mirror programs/solarproof/src/lib.rs.

export const PROTOCOL_VERSION = 1;

export const SEEDS = {
  config: "config",
  project: "project",
  evidence: "evidence",
} as const;

export const MAX_NAME_LEN = 64;
export const MAX_URI_LEN = 200;
export const MAX_LOCATION_LEN = 64;
export const MAX_ISSUER_LABEL_LEN = 64;
export const SHA256_LEN = 32;

/** Anchor instruction discriminators (first 8 bytes of sha256("global:<name>")). */
export const INSTRUCTION_DISCRIMINATORS = {
  initialize: [175, 175, 109, 31, 13, 152, 155, 237],
  create_project: [148, 219, 181, 42, 221, 114, 145, 190],
  update_project: [2, 196, 131, 92, 28, 139, 179, 94],
  commit_evidence: [91, 113, 9, 164, 213, 12, 27, 29],
  revoke_evidence: [204, 129, 166, 164, 192, 38, 219, 123],
  set_paused: [91, 60, 125, 192, 176, 225, 166, 218],
} as const;

/** Anchor account discriminators (first 8 bytes of sha256("account:<Name>")). */
export const ACCOUNT_DISCRIMINATORS = {
  ProtocolConfig: [207, 91, 250, 28, 152, 179, 215, 209],
  Project: [205, 168, 189, 202, 181, 247, 142, 19],
  Evidence: [160, 73, 93, 206, 99, 242, 62, 92],
} as const;

export const SYSTEM_PROGRAM_ID = "11111111111111111111111111111111";

/** Fallback program id; real Devnet id supplied via env. Never a private key. */
export const DEFAULT_PROGRAM_ID = "BbuLUjYJTKv6QVxxaG4cCQhbiZR1DqBgYGk4RCtH22Tu";

export const DEFAULT_DEVNET_RPC = "https://api.devnet.solana.com";
