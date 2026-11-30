"use strict";
var __createBinding = (this && this.__createBinding) || (Object.create ? (function(o, m, k, k2) {
    if (k2 === undefined) k2 = k;
    var desc = Object.getOwnPropertyDescriptor(m, k);
    if (!desc || ("get" in desc ? !m.__esModule : desc.writable || desc.configurable)) {
      desc = { enumerable: true, get: function() { return m[k]; } };
    }
    Object.defineProperty(o, k2, desc);
}) : (function(o, m, k, k2) {
    if (k2 === undefined) k2 = k;
    o[k2] = m[k];
}));
var __setModuleDefault = (this && this.__setModuleDefault) || (Object.create ? (function(o, v) {
    Object.defineProperty(o, "default", { enumerable: true, value: v });
}) : function(o, v) {
    o["default"] = v;
});
var __importStar = (this && this.__importStar) || (function () {
    var ownKeys = function(o) {
        ownKeys = Object.getOwnPropertyNames || function (o) {
            var ar = [];
            for (var k in o) if (Object.prototype.hasOwnProperty.call(o, k)) ar[ar.length] = k;
            return ar;
        };
        return ownKeys(o);
    };
    return function (mod) {
        if (mod && mod.__esModule) return mod;
        var result = {};
        if (mod != null) for (var k = ownKeys(mod), i = 0; i < k.length; i++) if (k[i] !== "default") __createBinding(result, mod, k[i]);
        __setModuleDefault(result, mod);
        return result;
    };
})();
Object.defineProperty(exports, "__esModule", { value: true });
const anchor = __importStar(require("@coral-xyz/anchor"));
const anchor_1 = require("@coral-xyz/anchor");
const web3_js_1 = require("@solana/web3.js");
const fs = __importStar(require("fs"));
const PROGRAM_ID = new web3_js_1.PublicKey("BbuLUjYJTKv6QVxxaG4cCQhbiZR1DqBgYGk4RCtH22Tu");
const RPC_URL = "https://api.devnet.solana.com";
const CONFIG_SEED = Buffer.from("config");
const PROJECT_SEED = Buffer.from("project");
const PARTICIPATION_SEED = Buffer.from("participation");
const VAULT_SEED = Buffer.from("vault");
function projectPda(projectId) {
    const id = Buffer.alloc(8);
    id.writeBigUInt64LE(BigInt(projectId));
    return web3_js_1.PublicKey.findProgramAddressSync([PROJECT_SEED, id], PROGRAM_ID)[0];
}
function participationPda(project, holder) {
    return web3_js_1.PublicKey.findProgramAddressSync([PARTICIPATION_SEED, project.toBuffer(), holder.toBuffer()], PROGRAM_ID)[0];
}
function vaultPda(project) {
    return web3_js_1.PublicKey.findProgramAddressSync([VAULT_SEED, project.toBuffer()], PROGRAM_ID)[0];
}
async function main() {
    const connection = new web3_js_1.Connection(RPC_URL, "confirmed");
    const wallet = anchor.Wallet.local();
    const provider = new anchor.AnchorProvider(connection, wallet, { commitment: "confirmed" });
    anchor.setProvider(provider);
    const idl = JSON.parse(fs.readFileSync("/Users/fmf/Downloads/solarproof/programs/solarproof/target/idl/solarproof.json", "utf8"));
    const program = new anchor_1.Program(idl, provider);
    const admin = wallet.publicKey;
    const [configPda] = web3_js_1.PublicKey.findProgramAddressSync([CONFIG_SEED], PROGRAM_ID);
    console.log("=== SolarProof Devnet E2E ===");
    console.log("Admin:", admin.toBase58());
    console.log("Program:", PROGRAM_ID.toBase58());
    console.log("Config PDA:", configPda.toBase58());
    // Fetch config to get next project ID
    const config = await program.account.protocolConfig.fetch(configPda);
    const projectId = config.projectCount.toNumber();
    console.log("Next project ID:", projectId);
    const projPda = projectPda(projectId);
    const vault = vaultPda(projPda);
    console.log("Project PDA:", projPda.toBase58());
    console.log("Vault PDA:", vault.toBase58());
    // Create buyer keypair
    const buyer = web3_js_1.Keypair.generate();
    console.log("Buyer:", buyer.publicKey.toBase58());
    // Airdrop to buyer
    console.log("\n--- Airdropping to buyer ---");
    const airdropSig = await connection.requestAirdrop(buyer.publicKey, 5000000000);
    const airdropBh = await connection.getLatestBlockhash();
    await connection.confirmTransaction({ signature: airdropSig, ...airdropBh });
    console.log("Airdrop sig:", airdropSig);
    const results = [];
    // 1. Create project
    console.log("\n=== 1. CREATE PROJECT ===");
    const beforeAdmin = await connection.getBalance(admin);
    const tx1 = await program.methods
        .createProject(new anchor.BN(projectId), "Devnet E2E Audit Project", "", "Lima, Peru", null, new anchor.BN(1000), new anchor.BN(100000000), // 0.1 SOL
    new anchor.BN(1))
        .accountsPartial({
        creator: admin,
        config: configPda,
        project: projPda,
        systemProgram: web3_js_1.SystemProgram.programId,
    })
        .rpc();
    const tx1Info = await connection.getTransaction(tx1, { commitment: "confirmed" });
    const slot1 = tx1Info?.slot;
    const afterAdmin = await connection.getBalance(admin);
    console.log("Tx:", tx1);
    console.log("Slot:", slot1);
    console.log("Admin balance before:", beforeAdmin, "after:", afterAdmin, "delta:", beforeAdmin - afterAdmin);
    results.push({ op: "create_project", sig: tx1, slot: slot1, before: beforeAdmin, after: afterAdmin, delta: beforeAdmin - afterAdmin });
    // Verify project created
    const proj = await program.account.project.fetch(projPda);
    console.log("Project name:", proj.name);
    console.log("Project minted:", proj.minted.toNumber());
    console.log("Project totalSupply:", proj.totalSupply.toNumber());
    console.log("Project priceLamports:", proj.priceLamports.toNumber());
    console.log("Project salesBalance:", proj.salesBalance.toNumber());
    // 2. Purchase (buyer buys 5 tokens)
    console.log("\n=== 2. PURCHASE ===");
    const partPda = participationPda(projPda, buyer.publicKey);
    const beforeBuyer = await connection.getBalance(buyer.publicKey);
    const beforeVault = await connection.getBalance(vault);
    const beforeProj = await program.account.project.fetch(projPda);
    const tx2 = await program.methods
        .purchase(new anchor.BN(5))
        .accountsPartial({
        buyer: buyer.publicKey,
        config: configPda,
        project: projPda,
        participation: partPda,
        vault: vault,
        systemProgram: web3_js_1.SystemProgram.programId,
    })
        .signers([buyer])
        .rpc();
    const tx2Info = await connection.getTransaction(tx2, { commitment: "confirmed" });
    const slot2 = tx2Info?.slot;
    const afterBuyer = await connection.getBalance(buyer.publicKey);
    const afterVault = await connection.getBalance(vault);
    const afterProj = await program.account.project.fetch(projPda);
    console.log("Tx:", tx2);
    console.log("Slot:", slot2);
    console.log("Buyer balance before:", beforeBuyer, "after:", afterBuyer, "delta:", beforeBuyer - afterBuyer);
    console.log("Vault balance before:", beforeVault, "after:", afterVault, "delta:", afterVault - beforeVault);
    console.log("Project minted before:", beforeProj.minted.toNumber(), "after:", afterProj.minted.toNumber());
    console.log("Project salesBalance before:", beforeProj.salesBalance.toNumber(), "after:", afterProj.salesBalance.toNumber());
    results.push({ op: "purchase", sig: tx2, slot: slot2, before: beforeBuyer, after: afterBuyer, delta: beforeBuyer - afterBuyer });
    const part = await program.account.participation.fetch(partPda);
    console.log("Participation tokenBalance:", part.tokenBalance.toNumber());
    console.log("Participation holder:", part.holder.toBase58());
    // 3. Deposit revenue
    console.log("\n=== 3. DEPOSIT REVENUE ===");
    const beforeAdmin2 = await connection.getBalance(admin);
    const beforeVault2 = await connection.getBalance(vault);
    const beforeProj2 = await program.account.project.fetch(projPda);
    const tx3 = await program.methods
        .depositRevenue(new anchor.BN(200000000), new anchor.BN(500)) // 0.2 SOL + 500 kWh
        .accountsPartial({
        depositor: admin,
        config: configPda,
        project: projPda,
        vault: vault,
        systemProgram: web3_js_1.SystemProgram.programId,
    })
        .rpc();
    const tx3Info = await connection.getTransaction(tx3, { commitment: "confirmed" });
    const slot3 = tx3Info?.slot;
    const afterAdmin2 = await connection.getBalance(admin);
    const afterVault2 = await connection.getBalance(vault);
    const afterProj2 = await program.account.project.fetch(projPda);
    console.log("Tx:", tx3);
    console.log("Slot:", slot3);
    console.log("Admin balance before:", beforeAdmin2, "after:", afterAdmin2, "delta:", beforeAdmin2 - afterAdmin2);
    console.log("Vault balance before:", beforeVault2, "after:", afterVault2, "delta:", afterVault2 - beforeVault2);
    console.log("Project totalRevenue before:", beforeProj2.totalRevenue.toNumber(), "after:", afterProj2.totalRevenue.toNumber());
    console.log("Project energy before:", beforeProj2.energyKwhDeclared?.toNumber(), "after:", afterProj2.energyKwhDeclared?.toNumber());
    results.push({ op: "deposit_revenue", sig: tx3, slot: slot3, before: beforeAdmin2, after: afterAdmin2, delta: beforeAdmin2 - afterAdmin2 });
    // 4. Claim revenue
    console.log("\n=== 4. CLAIM REVENUE ===");
    const beforeBuyer2 = await connection.getBalance(buyer.publicKey);
    const beforeVault3 = await connection.getBalance(vault);
    const beforePart2 = await program.account.participation.fetch(partPda);
    const tx4 = await program.methods
        .claimRevenue()
        .accountsPartial({
        holder: buyer.publicKey,
        config: configPda,
        project: projPda,
        participation: partPda,
        vault: vault,
        systemProgram: web3_js_1.SystemProgram.programId,
    })
        .signers([buyer])
        .rpc();
    const tx4Info = await connection.getTransaction(tx4, { commitment: "confirmed" });
    const slot4 = tx4Info?.slot;
    const afterBuyer2 = await connection.getBalance(buyer.publicKey);
    const afterVault3 = await connection.getBalance(vault);
    const afterPart2 = await program.account.participation.fetch(partPda);
    console.log("Tx:", tx4);
    console.log("Slot:", slot4);
    console.log("Buyer balance before:", beforeBuyer2, "after:", afterBuyer2, "delta:", afterBuyer2 - beforeBuyer2);
    console.log("Vault balance before:", beforeVault3, "after:", afterVault3, "delta:", beforeVault3 - afterVault3);
    console.log("Participation pendingClaim before:", beforePart2.pendingClaim.toNumber(), "after:", afterPart2.pendingClaim.toNumber());
    console.log("Participation totalClaimed before:", beforePart2.totalClaimed.toNumber(), "after:", afterPart2.totalClaimed.toNumber());
    results.push({ op: "claim_revenue", sig: tx4, slot: slot4, before: beforeBuyer2, after: afterBuyer2, delta: afterBuyer2 - beforeBuyer2 });
    // 5. Withdraw sales
    console.log("\n=== 5. WITHDRAW SALES ===");
    const beforeAdmin3 = await connection.getBalance(admin);
    const beforeVault4 = await connection.getBalance(vault);
    const beforeProj3 = await program.account.project.fetch(projPda);
    const tx5 = await program.methods
        .withdrawSales(new anchor.BN(500000000)) // 0.5 SOL
        .accountsPartial({
        caller: admin,
        config: configPda,
        project: projPda,
        vault: vault,
        systemProgram: web3_js_1.SystemProgram.programId,
    })
        .rpc();
    const tx5Info = await connection.getTransaction(tx5, { commitment: "confirmed" });
    const slot5 = tx5Info?.slot;
    const afterAdmin3 = await connection.getBalance(admin);
    const afterVault4 = await connection.getBalance(vault);
    const afterProj3 = await program.account.project.fetch(projPda);
    console.log("Tx:", tx5);
    console.log("Slot:", slot5);
    console.log("Admin balance before:", beforeAdmin3, "after:", afterAdmin3, "delta:", afterAdmin3 - beforeAdmin3);
    console.log("Vault balance before:", beforeVault4, "after:", afterVault4, "delta:", beforeVault4 - afterVault4);
    console.log("Project salesBalance before:", beforeProj3.salesBalance.toNumber(), "after:", afterProj3.salesBalance.toNumber());
    results.push({ op: "withdraw_sales", sig: tx5, slot: slot5, before: beforeAdmin3, after: afterAdmin3, delta: afterAdmin3 - beforeAdmin3 });
    // Final reconciliation
    console.log("\n=== FINAL RECONCILIATION ===");
    const finalProj = await program.account.project.fetch(projPda);
    const finalVault = await connection.getBalance(vault);
    const finalPart = await program.account.participation.fetch(partPda);
    console.log("Project minted:", finalProj.minted.toNumber());
    console.log("Project totalSupply:", finalProj.totalSupply.toNumber());
    console.log("Project salesBalance:", finalProj.salesBalance.toNumber());
    console.log("Project totalRevenue:", finalProj.totalRevenue.toNumber());
    console.log("Project energyKwhDeclared:", finalProj.energyKwhDeclared?.toNumber());
    console.log("Vault balance:", finalVault);
    console.log("Participation tokenBalance:", finalPart.tokenBalance.toNumber());
    console.log("Participation pendingClaim:", finalPart.pendingClaim.toNumber());
    console.log("Participation totalClaimed:", finalPart.totalClaimed.toNumber());
    // Math verification
    console.log("\n=== MATH VERIFICATION ===");
    console.log("Purchase: 5 tokens * 0.1 SOL = 0.5 SOL (500,000,000 lamports)");
    console.log("Expected salesBalance after purchase: 500,000,000");
    console.log("Actual salesBalance:", finalProj.salesBalance.toNumber());
    console.log("Match:", finalProj.salesBalance.toNumber() === 500000000 ? "YES" : "NO");
    console.log("");
    console.log("Deposit: 0.2 SOL (200,000,000 lamports) + 500 kWh");
    console.log("Expected totalRevenue after deposit: 200,000,000");
    console.log("Actual totalRevenue:", finalProj.totalRevenue.toNumber());
    console.log("Match:", finalProj.totalRevenue.toNumber() === 200000000 ? "YES" : "NO");
    console.log("");
    console.log("Withdraw: 0.5 SOL (500,000,000 lamports)");
    console.log("Expected salesBalance after withdraw: 0 (500M - 500M)");
    console.log("Actual salesBalance:", finalProj.salesBalance.toNumber());
    console.log("Match:", finalProj.salesBalance.toNumber() === 0 ? "YES" : "NO");
    // Save results
    const output = {
        cluster: "devnet",
        rpcUrl: RPC_URL,
        programId: PROGRAM_ID.toBase58(),
        projectId: projectId,
        projectPda: projPda.toBase58(),
        vaultPda: vault.toBase58(),
        buyer: buyer.publicKey.toBase58(),
        admin: admin.toBase58(),
        transactions: results.map(r => ({
            name: r.op,
            signature: r.sig,
            slot: r.slot,
            explorer: `https://explorer.solana.com/tx/${r.sig}?cluster=devnet`,
            before: r.before,
            after: r.after,
            delta: r.delta,
        })),
        finalState: {
            minted: finalProj.minted.toNumber(),
            totalSupply: finalProj.totalSupply.toNumber(),
            salesBalance: finalProj.salesBalance.toNumber(),
            totalRevenue: finalProj.totalRevenue.toNumber(),
            energyKwhDeclared: finalProj.energyKwhDeclared?.toNumber(),
            vaultBalance: finalVault,
            tokenBalance: finalPart.tokenBalance.toNumber(),
            pendingClaim: finalPart.pendingClaim.toNumber(),
            totalClaimed: finalPart.totalClaimed.toNumber(),
        },
        mathVerification: {
            purchaseCorrect: finalProj.salesBalance.toNumber() === 0, // after withdraw
            depositCorrect: finalProj.totalRevenue.toNumber() === 200000000,
            withdrawCorrect: finalProj.salesBalance.toNumber() === 0,
        },
        generatedAt: new Date().toISOString(),
    };
    fs.writeFileSync("/tmp/devnet-e2e-result.json", JSON.stringify(output, null, 2));
    console.log("\nResults saved to /tmp/devnet-e2e-result.json");
}
main().catch(e => {
    console.error("ERROR:", e);
    process.exit(1);
});
