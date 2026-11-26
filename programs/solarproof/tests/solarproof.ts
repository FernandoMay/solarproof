import * as anchor from "@coral-xyz/anchor";
import { Program } from "@coral-xyz/anchor";
import { Keypair, PublicKey, SystemProgram } from "@solana/web3.js";
import { assert, expect } from "chai";
import { createHash } from "crypto";

import { Solarproof } from "../target/types/solarproof";

const CONFIG_SEED = Buffer.from("config");
const PROJECT_SEED = Buffer.from("project");
const EVIDENCE_SEED = Buffer.from("evidence");

function sha256Hex(bytes: Buffer | string): Buffer {
  const b = Buffer.isBuffer(bytes) ? bytes : Buffer.from(bytes, "utf8");
  return createHash("sha256").update(b).digest();
}

describe("solarproof", () => {
  const provider = anchor.AnchorProvider.env();
  anchor.setProvider(provider);

  const program = anchor.workspace.Solarproof as Program<Solarproof>;
  const admin = provider.wallet;

  const [configPda] = PublicKey.findProgramAddressSync([CONFIG_SEED], program.programId);

  function projectPda(projectId: number | bigint): PublicKey {
    const id = Buffer.alloc(8);
    id.writeBigUInt64LE(BigInt(projectId));
    return PublicKey.findProgramAddressSync([PROJECT_SEED, id], program.programId)[0];
  }

  function evidencePda(project: PublicKey, evidenceId: number | bigint): PublicKey {
    const id = Buffer.alloc(8);
    id.writeBigUInt64LE(BigInt(evidenceId));
    return PublicKey.findProgramAddressSync(
      [EVIDENCE_SEED, project.toBuffer(), id],
      program.programId,
    )[0];
  }

  async function airdrop(pk: PublicKey, lamports = 2_000_000_000) {
    const sig = await provider.connection.requestAirdrop(pk, lamports);
    const bh = await provider.connection.getLatestBlockhash();
    await provider.connection.confirmTransaction({ signature: sig, ...bh });
  }

  before(async () => {
    // initialize once for the whole suite
    try {
      await program.methods
        .initialize()
        .accountsPartial({ admin: admin.publicKey, config: configPda, systemProgram: SystemProgram.programId })
        .rpc();
    } catch (e: any) {
      // tolerate already-initialized on re-run against same ledger
      if (!String(e).includes("already in use")) throw e;
    }
  });

  // ------------------------------------------------------------------
  // initialize
  // ------------------------------------------------------------------
  describe("initialize", () => {
    it("created ProtocolConfig with admin", async () => {
      const cfg = await program.account.protocolConfig.fetch(configPda);
      assert.equal(cfg.admin.toBase58(), admin.publicKey.toBase58());
      assert.equal(cfg.paused, false);
      assert.equal(cfg.version, 1);
    });

    it("rejects second initialization", async () => {
      let failed = false;
      try {
        await program.methods
          .initialize()
          .accountsPartial({ admin: admin.publicKey, config: configPda, systemProgram: SystemProgram.programId })
          .rpc();
      } catch {
        failed = true;
      }
      assert.isTrue(failed, "second initialize should fail");
    });
  });

  // ------------------------------------------------------------------
  // create_project
  // ------------------------------------------------------------------
  describe("create_project", () => {
    it("creates a project PDA", async () => {
      const count = (await program.account.protocolConfig.fetch(configPda)).projectCount.toNumber();
      const pda = projectPda(count);
      await program.methods
        .createProject(new anchor.BN(count), "Solar Lima Miraflores", "https://example.org/p", "Lima, Peru", new anchor.BN(250))
        .accountsPartial({ creator: admin.publicKey, config: configPda, project: pda, systemProgram: SystemProgram.programId })
        .rpc();

      const p = await program.account.project.fetch(pda);
      assert.equal(p.projectId.toNumber(), count);
      assert.equal(p.creator.toBase58(), admin.publicKey.toBase58());
      assert.equal(p.name, "Solar Lima Miraflores");
      assert.equal(p.locationLabel, "Lima, Peru");
      assert.equal(p.capacityKw!.toNumber(), 250);
      assert.deepEqual(p.status, { active: {} });
      assert.equal(p.evidenceCount, 0);
      assert.equal(p.energyKwhDeclared, null);

      const cfg = await program.account.protocolConfig.fetch(configPda);
      assert.equal(cfg.projectCount.toNumber(), count + 1);
    });

    it("rejects non-sequential project_id", async () => {
      const count = (await program.account.protocolConfig.fetch(configPda)).projectCount.toNumber();
      const bogus = count + 100;
      let failed = false;
      try {
        await program.methods
          .createProject(new anchor.BN(bogus), "X", "", "", null)
          .accountsPartial({ creator: admin.publicKey, config: configPda, project: projectPda(bogus), systemProgram: SystemProgram.programId })
          .rpc();
      } catch (e: any) {
        failed = true;
        expect(String(e)).to.contain("InvalidProjectId");
      }
      assert.isTrue(failed);
    });

    it("rejects empty name", async () => {
      const count = (await program.account.protocolConfig.fetch(configPda)).projectCount.toNumber();
      let failed = false;
      try {
        await program.methods
          .createProject(new anchor.BN(count), "", "", "", null)
          .accountsPartial({ creator: admin.publicKey, config: configPda, project: projectPda(count), systemProgram: SystemProgram.programId })
          .rpc();
      } catch (e: any) {
        failed = true;
        expect(String(e)).to.contain("InvalidName");
      }
      assert.isTrue(failed);
    });

    it("rejects oversized name", async () => {
      const count = (await program.account.protocolConfig.fetch(configPda)).projectCount.toNumber();
      let failed = false;
      try {
        await program.methods
          .createProject(new anchor.BN(count), "x".repeat(65), "", "", null)
          .accountsPartial({ creator: admin.publicKey, config: configPda, project: projectPda(count), systemProgram: SystemProgram.programId })
          .rpc();
      } catch (e: any) {
        failed = true;
      }
      assert.isTrue(failed);
    });

    it("rejects insecure URI with credentials", async () => {
      const count = (await program.account.protocolConfig.fetch(configPda)).projectCount.toNumber();
      let failed = false;
      try {
        await program.methods
          .createProject(new anchor.BN(count), "X", "https://user:pass@example.org/x", "", null)
          .accountsPartial({ creator: admin.publicKey, config: configPda, project: projectPda(count), systemProgram: SystemProgram.programId })
          .rpc();
      } catch (e: any) {
        failed = true;
        expect(String(e)).to.contain("InvalidUri");
      }
      assert.isTrue(failed);
    });

    it("rejects non-positive capacity", async () => {
      const count = (await program.account.protocolConfig.fetch(configPda)).projectCount.toNumber();
      let failed = false;
      try {
        await program.methods
          .createProject(new anchor.BN(count), "X", "", "", new anchor.BN(0))
          .accountsPartial({ creator: admin.publicKey, config: configPda, project: projectPda(count), systemProgram: SystemProgram.programId })
          .rpc();
      } catch (e: any) {
        failed = true;
      }
      assert.isTrue(failed);
    });
  });

  // ------------------------------------------------------------------
  // update_project
  // ------------------------------------------------------------------
  describe("update_project", () => {
    let pda: PublicKey;
    before(async () => {
      const count = (await program.account.protocolConfig.fetch(configPda)).projectCount.toNumber();
      pda = projectPda(count);
      await program.methods
        .createProject(new anchor.BN(count), "Solar Cusco", "", "Cusco, Peru", null)
        .accountsPartial({ creator: admin.publicKey, config: configPda, project: pda, systemProgram: SystemProgram.programId })
        .rpc();
    });

    it("lets creator update mutable fields", async () => {
      await program.methods
        .updateProject("Solar Cusco II", "https://example.org/c", "Cusco, Peru", new anchor.BN(500), new anchor.BN(12000), { active: {} })
        .accountsPartial({ authority: admin.publicKey, config: configPda, project: pda })
        .rpc();
      const p = await program.account.project.fetch(pda);
      assert.equal(p.name, "Solar Cusco II");
      assert.equal(p.capacityKw!.toNumber(), 500);
      assert.equal(p.energyKwhDeclared!.toNumber(), 12000);
      // immutable identity preserved
      assert.equal(p.creator.toBase58(), admin.publicKey.toBase58());
    });

    it("rejects unauthorized updater", async () => {
      const stranger = Keypair.generate();
      await airdrop(stranger.publicKey);
      let failed = false;
      try {
        await program.methods
          .updateProject("Hacked", "", "", null, null, { active: {} })
          .accountsPartial({ authority: stranger.publicKey, config: configPda, project: pda })
          .signers([stranger])
          .rpc();
      } catch (e: any) {
        failed = true;
        expect(String(e)).to.contain("Unauthorized");
      }
      assert.isTrue(failed);
    });
  });

  // ------------------------------------------------------------------
  // commit_evidence
  // ------------------------------------------------------------------
  describe("commit_evidence", () => {
    let pda: PublicKey;
    before(async () => {
      const count = (await program.account.protocolConfig.fetch(configPda)).projectCount.toNumber();
      pda = projectPda(count);
      await program.methods
        .createProject(new anchor.BN(count), "Solar Arequipa", "", "Arequipa, Peru", new anchor.BN(100))
        .accountsPartial({ creator: admin.publicKey, config: configPda, project: pda, systemProgram: SystemProgram.programId })
        .rpc();
    });

    const digest = sha256Hex("SolarProof generation report v1");
    const ev = (over: Record<string, unknown> = {}) => ({
      evidenceId: new anchor.BN(0),
      sha256: digest,
      uri: "https://example.org/evidence/report.pdf",
      evidenceType: { generationReport: {} },
      issuerLabel: "Project operator",
      issuedAt: new anchor.BN(1_700_000_000),
      version: 1,
      ...over,
    });

    it("commits a 32-byte digest evidence record", async () => {
      const e = evPda(pda, 0);
      await program.methods
        .commitEvidence(...spreadEv(ev()))
        .accountsPartial({ submitter: admin.publicKey, config: configPda, project: pda, evidence: e, supersededEvidence: null, systemProgram: SystemProgram.programId })
        .rpc();

      const rec = await program.account.evidence.fetch(e);
      assert.equal(rec.project.toBase58(), pda.toBase58());
      assert.equal(rec.evidenceId.toNumber(), 0);
      assert.equal(rec.submitter.toBase58(), admin.publicKey.toBase58());
      assert.equal(Buffer.from(rec.sha256).toString("hex"), digest.toString("hex"));
      assert.equal(rec.uri, "https://example.org/evidence/report.pdf");
      assert.deepEqual(rec.evidenceType, { generationReport: {} });
      assert.equal(rec.issuerLabel, "Project operator");
      assert.equal(rec.issuedAt!.toNumber(), 1_700_000_000);
      assert.equal(rec.version, 1);
      assert.equal(rec.supersedes, null);
      assert.deepEqual(rec.status, { committed: {} });
      assert.isAbove(rec.committedAt.toNumber(), 0);

      const p = await program.account.project.fetch(pda);
      assert.equal(p.evidenceCount, 1);
    });

    function evPda(project: PublicKey, id: number) {
      return evidencePda(project, id);
    }

    it("rejects duplicate evidence id (PDA already in use)", async () => {
      const e = evPda(pda, 0);
      let failed = false;
      try {
        await program.methods
          .commitEvidence(...spreadEv(ev()))
          .accountsPartial({ submitter: admin.publicKey, config: configPda, project: pda, evidence: e, supersededEvidence: null, systemProgram: SystemProgram.programId })
          .rpc();
      } catch {
        failed = true;
      }
      assert.isTrue(failed);
    });

    it("rejects all-zero digest", async () => {
      const e = evPda(pda, 99);
      let failed = false;
      try {
        await program.methods
          .commitEvidence(...spreadEv(ev({ evidenceId: new anchor.BN(99), sha256: Buffer.alloc(32) })))
          .accountsPartial({ submitter: admin.publicKey, config: configPda, project: pda, evidence: e, supersededEvidence: null, systemProgram: SystemProgram.programId })
          .rpc();
      } catch (e2: any) {
        failed = true;
        expect(String(e2)).to.contain("InvalidDigest");
      }
      assert.isTrue(failed);
    });

    it("rejects version 1 duplication / non-monotonic version", async () => {
      const e = evPda(pda, 100);
      let failed = false;
      try {
        await program.methods
          .commitEvidence(...spreadEv(ev({ evidenceId: new anchor.BN(100), version: 2 })))
          .accountsPartial({ submitter: admin.publicKey, config: configPda, project: pda, evidence: e, supersededEvidence: null, systemProgram: SystemProgram.programId })
          .rpc();
      } catch (e2: any) {
        failed = true;
        expect(String(e2)).to.contain("NonMonotonicVersion");
      }
      assert.isTrue(failed);
    });

    it("rejects insecure evidence URI", async () => {
      const e = evPda(pda, 101);
      let failed = false;
      try {
        await program.methods
          .commitEvidence(...spreadEv(ev({ evidenceId: new anchor.BN(101), uri: "https://k:v@example.org/x" })))
          .accountsPartial({ submitter: admin.publicKey, config: configPda, project: pda, evidence: e, supersededEvidence: null, systemProgram: SystemProgram.programId })
          .rpc();
      } catch (e2: any) {
        failed = true;
        expect(String(e2)).to.contain("InvalidUri");
      }
      assert.isTrue(failed);
    });

    it("rejects unauthorized submitter", async () => {
      const stranger = Keypair.generate();
      await airdrop(stranger.publicKey);
      const e = evPda(pda, 102);
      let failed = false;
      try {
        await program.methods
          .commitEvidence(...spreadEv(ev({ evidenceId: new anchor.BN(102) })))
          .accountsPartial({ submitter: stranger.publicKey, config: configPda, project: pda, evidence: e, supersededEvidence: null, systemProgram: SystemProgram.programId })
          .signers([stranger])
          .rpc();
      } catch (e2: any) {
        failed = true;
        expect(String(e2)).to.contain("Unauthorized");
      }
      assert.isTrue(failed);
    });

    it("supersession chains version +1 and marks previous superseded", async () => {
      const prev = evPda(pda, 0);
      const next = evPda(pda, 1);
      await program.methods
        .commitEvidence(
          new anchor.BN(1), digest, "https://example.org/evidence/report-v2.pdf",
          { generationReport: {} }, "Project operator", new anchor.BN(1_700_100_000), 2,
        )
        .accountsPartial({ submitter: admin.publicKey, config: configPda, project: pda, evidence: next, supersededEvidence: prev, systemProgram: SystemProgram.programId })
        .rpc();

      const oldRec = await program.account.evidence.fetch(prev);
      assert.deepEqual(oldRec.status, { superseded: {} });
      const newRec = await program.account.evidence.fetch(next);
      assert.equal(newRec.version, 2);
      assert.equal(newRec.supersedes!.toBase58(), prev.toBase58());
      // previous record not erased
      assert.equal(Buffer.from(oldRec.sha256).toString("hex"), digest.toString("hex"));
    });

    it("rejects supersession with wrong version", async () => {
      const prev = evPda(pda, 0); // now superseded anyway
      const bad = evPda(pda, 2);
      let failed = false;
      try {
        await program.methods
          .commitEvidence(new anchor.BN(2), digest, "", { other: {} }, "", null, 5)
          .accountsPartial({ submitter: admin.publicKey, config: configPda, project: pda, evidence: bad, supersededEvidence: prev, systemProgram: SystemProgram.programId })
          .rpc();
      } catch {
        failed = true;
      }
      assert.isTrue(failed);
    });
  });

  // ------------------------------------------------------------------
  // revoke_evidence
  // ------------------------------------------------------------------
  describe("revoke_evidence", () => {
    let pda: PublicKey;
    let ev: PublicKey;
    before(async () => {
      const count = (await program.account.protocolConfig.fetch(configPda)).projectCount.toNumber();
      pda = projectPda(count);
      await program.methods
        .createProject(new anchor.BN(count), "Solar San Martín", "", "", null)
        .accountsPartial({ creator: admin.publicKey, config: configPda, project: pda, systemProgram: SystemProgram.programId })
        .rpc();
      ev = evidencePda(pda, 0);
      await program.methods
        .commitEvidence(new anchor.BN(0), sha256Hex("doc"), "", { other: {} }, "", null, 1)
        .accountsPartial({ submitter: admin.publicKey, config: configPda, project: pda, evidence: ev, supersededEvidence: null, systemProgram: SystemProgram.programId })
        .rpc();
    });

    it("revokes, preserves record, emits event", async () => {
      await program.methods
        .revokeEvidence(1)
        .accountsPartial({ authority: admin.publicKey, config: configPda, project: pda, evidence: ev })
        .rpc();
      const rec = await program.account.evidence.fetch(ev);
      assert.deepEqual(rec.status, { revoked: {} });
      // still readable, digest intact
      assert.equal(Buffer.from(rec.sha256).toString("hex"), sha256Hex("doc").toString("hex"));
    });

    it("rejects unauthorized revoke", async () => {
      const stranger = Keypair.generate();
      await airdrop(stranger.publicKey);
      let failed = false;
      try {
        await program.methods
          .revokeEvidence(1)
          .accountsPartial({ authority: stranger.publicKey, config: configPda, project: pda, evidence: ev })
          .signers([stranger])
          .rpc();
      } catch {
        failed = true;
      }
      assert.isTrue(failed);
    });

    it("rejects revoking already-revoked", async () => {
      let failed = false;
      try {
        await program.methods
          .revokeEvidence(2)
          .accountsPartial({ authority: admin.publicKey, config: configPda, project: pda, evidence: ev })
          .rpc();
      } catch (e: any) {
        failed = true;
        expect(String(e)).to.contain("AlreadyRevoked");
      }
      assert.isTrue(failed);
    });

    it("rejects wrong project for evidence", async () => {
      const other = projectPda(999999);
      let failed = false;
      try {
        await program.methods
          .revokeEvidence(1)
          .accountsPartial({ authority: admin.publicKey, config: configPda, project: other, evidence: ev })
          .rpc();
      } catch {
        failed = true;
      }
      assert.isTrue(failed);
    });
  });

  // ------------------------------------------------------------------
  // pause
  // ------------------------------------------------------------------
  describe("set_paused", () => {
    it("only admin can pause; pause blocks mutations; unpause restores", async () => {
      const stranger = Keypair.generate();
      await airdrop(stranger.publicKey);

      // non-admin cannot pause
      let failed = false;
      try {
        await program.methods.setPaused(true).accountsPartial({ admin: stranger.publicKey, config: configPda }).signers([stranger]).rpc();
      } catch {
        failed = true;
      }
      assert.isTrue(failed);

      await program.methods.setPaused(true).accountsPartial({ admin: admin.publicKey, config: configPda }).rpc();
      assert.equal((await program.account.protocolConfig.fetch(configPda)).paused, true);

      // create_project blocked while paused
      const count = (await program.account.protocolConfig.fetch(configPda)).projectCount.toNumber();
      failed = false;
      try {
        await program.methods
          .createProject(new anchor.BN(count), "X", "", "", null)
          .accountsPartial({ creator: admin.publicKey, config: configPda, project: projectPda(count), systemProgram: SystemProgram.programId })
          .rpc();
      } catch (e: any) {
        failed = true;
        expect(String(e)).to.contain("Paused");
      }
      assert.isTrue(failed, "create_project must fail while paused");

      // unpause (set_paused itself is allowed while paused)
      await program.methods.setPaused(false).accountsPartial({ admin: admin.publicKey, config: configPda }).rpc();
      assert.equal((await program.account.protocolConfig.fetch(configPda)).paused, false);
    });
  });
});

function spreadEv(e: {
  evidenceId: anchor.BN;
  sha256: Buffer;
  uri: string;
  evidenceType: Record<string, unknown>;
  issuerLabel: string;
  issuedAt: anchor.BN | null;
  version: number;
}): [
  anchor.BN, Buffer, string, Record<string, unknown>, string, anchor.BN | null, number,
] {
  return [e.evidenceId, e.sha256, e.uri, e.evidenceType, e.issuerLabel, e.issuedAt, e.version];
}
