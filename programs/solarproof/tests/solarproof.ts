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
        .createProject(new anchor.BN(count), "Solar Lima Miraflores", "https://example.org/p", "Lima, Peru", new anchor.BN(250), new anchor.BN(1000), new anchor.BN(100000000), new anchor.BN(10))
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
          .createProject(new anchor.BN(bogus), "X", "", "", null, new anchor.BN(100), new anchor.BN(100000000), new anchor.BN(1))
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
          .createProject(new anchor.BN(count), "", "", "", null, new anchor.BN(100), new anchor.BN(100000000), new anchor.BN(1))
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
          .createProject(new anchor.BN(count), "x".repeat(65), "", "", null, new anchor.BN(100), new anchor.BN(100000000), new anchor.BN(1))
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
          .createProject(new anchor.BN(count), "X", "https://user:pass@example.org/x", "", null, new anchor.BN(100), new anchor.BN(100000000), new anchor.BN(1))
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
          .createProject(new anchor.BN(count), "X", "", "", new anchor.BN(0), new anchor.BN(100), new anchor.BN(100000000), new anchor.BN(1))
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
        .createProject(new anchor.BN(count), "Solar Cusco", "", "Cusco, Peru", null, new anchor.BN(500), new anchor.BN(200000000), new anchor.BN(5))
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
        .createProject(new anchor.BN(count), "Solar Arequipa", "", "Arequipa, Peru", new anchor.BN(100), new anchor.BN(200), new anchor.BN(50000000), new anchor.BN(1))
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
        .createProject(new anchor.BN(count), "Solar San Martín", "", "", null, new anchor.BN(100), new anchor.BN(100000000), new anchor.BN(1))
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
          .createProject(new anchor.BN(count), "X", "", "", null, new anchor.BN(100), new anchor.BN(100000000), new anchor.BN(1))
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

// ---------------------------------------------------------------------------
// Financial layer (purchase / deposit / claim / withdraw)
// ---------------------------------------------------------------------------

describe("financial", () => {
  let projectPda: PublicKey;
  let projectId: number;
  let buyer: Keypair;
  let participationPda: PublicKey;

  before(async () => {
    projectId = (await program.account.protocolConfig.fetch(configPda)).projectCount.toNumber();
    projectPda = projectPdaTopLevel(projectId);
    await program.methods
      .createProject(new anchor.BN(projectId), "Financial Demo", "", "", null, new anchor.BN(1000), new anchor.BN(100000000), new anchor.BN(1))
      .accountsPartial({ creator: admin.publicKey, config: configPda, project: projectPda, systemProgram: SystemProgram.programId })
      .rpc();

    buyer = Keypair.generate();
    await airdrop(buyer.publicKey, 5_000_000_000);
    participationPda = PublicKey.findProgramAddressSync(
      [Buffer.from("participation"), projectPda.toBuffer(), buyer.publicKey.toBuffer()],
      program.programId,
    )[0];
  });

  it("buyer can purchase participation", async () => {
    await program.methods
      .purchase(new anchor.BN(10))
      .accountsPartial({ buyer: buyer.publicKey, config: configPda, project: projectPda, participation: participationPda, vault: PublicKey.findProgramAddressSync([Buffer.from("vault"), projectPda.toBuffer()], program.programId)[0], systemProgram: SystemProgram.programId })
      .signers([buyer])
      .rpc();

    const p = await program.account.project.fetch(projectPda);
    assert.equal(p.minted.toNumber(), 10);
    assert.equal(p.salesBalance.toNumber(), 1_000_000_000); // 10 * 100_000_000

    const part = await program.account.participation.fetch(participationPda);
    assert.equal(part.tokenBalance.toNumber(), 10);
    assert.equal(part.holder.toBase58(), buyer.publicKey.toBase58());
  });

  it("creator can deposit revenue", async () => {
    // fund admin for deposit
    await airdrop(admin.publicKey, 2_000_000_000);
    await program.methods
      .depositRevenue(new anchor.BN(500_000_000), new anchor.BN(1000))
      .accountsPartial({ depositor: admin.publicKey, config: configPda, project: projectPda, vault: PublicKey.findProgramAddressSync([Buffer.from("vault"), projectPda.toBuffer()], program.programId)[0], systemProgram: SystemProgram.programId })
      .rpc();

    const p = await program.account.project.fetch(projectPda);
    assert.isTrue(p.rewardPerToken.toString() !== "0");
    assert.equal(p.totalRevenue.toNumber(), 1_500_000_000);
    assert.equal(p.energyKwhDeclared!.toNumber(), 1000);
  });

  it("holder can claim revenue", async () => {
    const before = await provider.connection.getBalance(buyer.publicKey);
    const claimed = await program.methods
      .claimRevenue()
      .accountsPartial({ holder: buyer.publicKey, config: configPda, project: projectPda, participation: participationPda, vault: PublicKey.findProgramAddressSync([Buffer.from("vault"), projectPda.toBuffer()], program.programId)[0], systemProgram: SystemProgram.programId })
      .signers([buyer])
      .rpc();
    // claim returns u64; verify via balance change
    const after = await provider.connection.getBalance(buyer.publicKey);
    assert.isTrue(after > before, "buyer balance should increase after claim");
  });

  it("creator can withdraw sales", async () => {
    const before = await provider.connection.getBalance(admin.publicKey);
    await program.methods
      .withdrawSales(new anchor.BN(500_000_000))
      .accountsPartial({ caller: admin.publicKey, config: configPda, project: projectPda, vault: PublicKey.findProgramAddressSync([Buffer.from("vault"), projectPda.toBuffer()], program.programId)[0], systemProgram: SystemProgram.programId })
      .rpc();
    const p = await program.account.project.fetch(projectPda);
    assert.equal(p.salesBalance.toNumber(), 500_000_000);
    const after = await provider.connection.getBalance(admin.publicKey);
    assert.isTrue(after > before);
  });

  it("late buyer gets no share of earlier deposit", async () => {
    // Create another project, buy early, deposit, then late buy, verify late gets 0
    const pid = (await program.account.protocolConfig.fetch(configPda)).projectCount.toNumber();
    const ppda = projectPdaTopLevel(pid);
    await program.methods
      .createProject(new anchor.BN(pid), "Late Buyer Test", "", "", null, new anchor.BN(1000), new anchor.BN(100000000), new anchor.BN(1))
      .accountsPartial({ creator: admin.publicKey, config: configPda, project: ppda, systemProgram: SystemProgram.programId })
      .rpc();

    const earlyBuyer = Keypair.generate();
    await airdrop(earlyBuyer.publicKey, 5_000_000_000);
    const earlyPart = PublicKey.findProgramAddressSync([Buffer.from("participation"), ppda.toBuffer(), earlyBuyer.publicKey.toBuffer()], program.programId)[0];
    await program.methods.purchase(new anchor.BN(10)).accountsPartial({ buyer: earlyBuyer.publicKey, config: configPda, project: ppda, participation: earlyPart, vault: PublicKey.findProgramAddressSync([Buffer.from("vault"), ppda.toBuffer()], program.programId)[0], systemProgram: SystemProgram.programId }).signers([earlyBuyer]).rpc();

    await program.methods.depositRevenue(new anchor.BN(1_000_000_000), new anchor.BN(0)).accountsPartial({ depositor: admin.publicKey, config: configPda, project: ppda, vault: PublicKey.findProgramAddressSync([Buffer.from("vault"), ppda.toBuffer()], program.programId)[0], systemProgram: SystemProgram.programId }).rpc();

    const lateBuyer = Keypair.generate();
    await airdrop(lateBuyer.publicKey, 5_000_000_000);
    const latePart = PublicKey.findProgramAddressSync([Buffer.from("participation"), ppda.toBuffer(), lateBuyer.publicKey.toBuffer()], program.programId)[0];
    await program.methods.purchase(new anchor.BN(10)).accountsPartial({ buyer: lateBuyer.publicKey, config: configPda, project: ppda, participation: latePart, vault: PublicKey.findProgramAddressSync([Buffer.from("vault"), ppda.toBuffer()], program.programId)[0], systemProgram: SystemProgram.programId }).signers([lateBuyer]).rpc();

    const lateClaimable = 0;
    // Verify via participation account
    const latePartAcc = await program.account.participation.fetch(latePart);
    assert.equal(latePartAcc.pendingClaim.toNumber(), 0, "late buyer should have 0 pending claim from earlier deposit");
  });
});

// helper alias (projectPda function already defined above as projectPda)

function projectPdaTopLevel(projectId: number | bigint): PublicKey {
  const id = Buffer.alloc(8);
  id.writeBigUInt64LE(BigInt(projectId));
  return PublicKey.findProgramAddressSync([Buffer.from("project"), id], new PublicKey("BbuLUjYJTKv6QVxxaG4cCQhbiZR1DqBgYGk4RCtH22Tu"))[0];
}

});
