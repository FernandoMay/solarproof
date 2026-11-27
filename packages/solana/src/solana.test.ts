import { describe, it, expect } from "vitest";
import { address } from "@solana/kit";
import {
  findConfigPda, findProjectPda, findEvidencePda,
  encodeCreateProject, encodeCommitEvidence, encodeInitialize, encodeSetPaused, encodeRevokeEvidence, encodeUpdateProject,
  BorshWriter, decodeProject, decodeEvidence, decodeProtocolConfig, base58Encode,
  explorerTxUrl, explorerAddressUrl,
} from "./index.js";

const PROGRAM = address("BbuLUjYJTKv6QVxxaG4cCQhbiZR1DqBgYGk4RCtH22Tu");
const CREATOR = address("11111111111111111111111111111111");

describe("PDA derivation", () => {
  it("config PDA is deterministic", async () => {
    const [a, bumpA] = await findConfigPda(PROGRAM);
    const [b] = await findConfigPda(PROGRAM);
    expect(a).toBe(b);
    expect(typeof bumpA).toBe("number");
  });

  it("project PDA seeds project + u64le id", async () => {
    const [p0] = await findProjectPda(PROGRAM, 0n);
    const [p1] = await findProjectPda(PROGRAM, 1n);
    expect(p0).not.toBe(p1);
    expect(await findProjectPda(PROGRAM, 0n)).toEqual(await findProjectPda(PROGRAM, 0n));
  });

  it("evidence PDA bound to project + id", async () => {
    const proj = (await findProjectPda(PROGRAM, 0n))[0];
    const [e0] = await findEvidencePda(PROGRAM, proj, 0n);
    const [e1] = await findEvidencePda(PROGRAM, proj, 1n);
    expect(e0).not.toBe(e1);
  });
});

describe("instruction encoding", () => {
  it("initialize has 8-byte discriminator + 3 accounts", async () => {
    const ix = await encodeInitialize({ admin: CREATOR, programId: PROGRAM });
    expect(ix.data ?? []).toHaveLength(8);
    expect(ix.accounts).toHaveLength(3);
    expect(ix.programAddress).toBe(PROGRAM);
  });

  it("create_project borsh layout", async () => {
    const ix = await encodeCreateProject({ creator: CREATOR, programId: PROGRAM, projectId: 0n, name: "Solar", capacityKw: 250n });
    // disc(8) + u64(8) + string name(4+5) + string(4+0) + string(4+0) + option(1+8)
    expect((ix.data ?? []).length).toBe(8 + 8 + 4 + 5 + 4 + 4 + 9 + 8 + 8 + 8);
    expect(ix.accounts).toHaveLength(4);
  });

  it("commit_evidence requires 32-byte sha256", async () => {
    const proj = (await findProjectPda(PROGRAM, 0n))[0];
    await expect(encodeCommitEvidence({ submitter: CREATOR, programId: PROGRAM, project: proj, evidenceId: 0n, sha256: new Uint8Array(31), evidenceType: "other" })).rejects.toThrow();
    const ix = await encodeCommitEvidence({ submitter: CREATOR, programId: PROGRAM, project: proj, evidenceId: 0n, sha256: new Uint8Array(32).fill(7), evidenceType: "generation_report", version: 1 });
    expect(ix.accounts).toHaveLength(6);
    // optional superseded = program id when None
    expect(ix.accounts[4].address).toBe(PROGRAM);
  });

  it("set_paused bool", async () => {
    const ix = await encodeSetPaused({ admin: CREATOR, programId: PROGRAM, paused: true });
    expect(Array.from(ix.data ?? [])).toEqual([...[91, 60, 125, 192, 176, 225, 166, 218], 1]);
  });

  it("revoke_evidence u16 reason", async () => {
    const proj = (await findProjectPda(PROGRAM, 0n))[0];
    const ix = await encodeRevokeEvidence({ authority: CREATOR, programId: PROGRAM, project: proj, evidenceId: 0n, reasonCode: 7 });
    expect((ix.data ?? []).length).toBe(8 + 2);
  });
});

describe("borsh writer", () => {
  it("encodes primitives", () => {
    const w = new BorshWriter().u8(1).bool(true).u16(258).u32(1).u64(2n).i64(-3n).string("hi").optionU64(null).optionU64(5n);
    expect(w.finish().length).toBe(1 + 1 + 2 + 4 + 8 + 8 + 4 + 2 + 1 + 1 + 8);
  });
});

describe("explorer urls", () => {
  it("devnet param", () => {
    expect(explorerTxUrl("sig", "devnet")).toBe("https://explorer.solana.com/tx/sig?cluster=devnet");
    expect(explorerAddressUrl("addr", "mainnet")).toBe("https://explorer.solana.com/address/addr");
  });
});

describe("base58", () => {
  it("encodes 32 zero bytes as 32 ones", () => {
    expect(base58Encode(new Uint8Array(32))).toBe("1".repeat(32));
  });
});
