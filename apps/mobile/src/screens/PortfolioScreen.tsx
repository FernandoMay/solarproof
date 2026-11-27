import React, { useEffect, useState, useCallback } from "react";
import { View, Text, StyleSheet } from "react-native";
import { useMobileWallet } from "@wallet-ui/react-native-kit";
import { Btn, Card, KV, Notice, C } from "../components/ui";
import { address } from "@solana/kit";
import { getRpc, PROGRAM_ID, CLUSTER } from "../config";
import { findParticipationPda, fetchAccountData, decodeParticipation, findProjectPda, decodeProject, encodeClaimRevenue } from "@solarproof/solana";
import { confirmSignature } from "../lib/chain";
import { explorerTxUrl } from "@solarproof/solana";

interface PortfolioItem {
  participation: ReturnType<typeof decodeParticipation>;
  project: ReturnType<typeof decodeProject> | null;
  participationPda: string;
  projectId: bigint;
}

export function PortfolioScreen({ onBack }: { onBack: () => void }) {
  const wallet = useMobileWallet();
  const [items, setItems] = useState<PortfolioItem[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [claiming, setClaiming] = useState<string | null>(null);
  const [claimResult, setClaimResult] = useState<string | null>(null);

  const load = useCallback(async () => {
    if (!wallet.account) return;
    setLoading(true); setError(null);
    try {
      const rpc = getRpc();
      const accounts = await rpc.getProgramAccounts(PROGRAM_ID, { encoding: "base64" }).send();
      const out: PortfolioItem[] = [];
      const PART_DISC = [237, 154, 142, 46, 143, 63, 189, 18];
      for (const a of accounts) {
        const bytes = b64(Array.isArray(a.account.data) ? a.account.data[0] : (a.account.data as string));
        if (bytes.length < 8 || !PART_DISC.every((v, i) => bytes[i] === v)) continue;
        try {
          const part = decodeParticipation(bytes);
          if (part.holder !== wallet.account.address) continue;
          const projAcct = await fetchAccountData(rpc, part.project as any);
          const proj = projAcct ? decodeProject(projAcct.data) : null;
          out.push({ participation: part, project: proj, participationPda: a.pubkey as string, projectId: proj?.projectId ?? 0n });
        } catch { /* skip */ }
      }
      setItems(out);
    } catch (e) { setError(e instanceof Error ? e.message : String(e)); }
    finally { setLoading(false); }
  }, [wallet.account]);

  useEffect(() => { if (wallet.account) void load(); }, [wallet.account, load]);

  async function claim(projectPubkey: string) {
    if (!wallet.account) return;
    setClaiming(projectPubkey); setClaimResult(null);
    try {
      const item = items.find((it) => it.participation.project === projectPubkey);
      const projId = item?.projectId ?? 0n;
      const ix = await encodeClaimRevenue({ holder: address(wallet.account.address), programId: PROGRAM_ID, projectId: projId });
      const sigs = await wallet.sendTransactions([ix]);
      const sig = typeof sigs === "string" ? sigs : (sigs as unknown as string[])[0];
      const status = await confirmSignature(sig);
      if (status === "confirmed" || status === "finalized") {
        setClaimResult(`Reclamado ✓ — tx: ${sig.slice(0, 12)}…`);
        void load();
      } else { setClaimResult(`Estado: ${status}`); }
    } catch (e) { setClaimResult(e instanceof Error ? e.message : String(e)); }
    finally { setClaiming(null); }
  }

  return (
    <View style={{ backgroundColor: C.bg }}>
      <Btn label="← Volver" ghost onPress={onBack} />
      <Text style={s.h1}>Portfolio</Text>
      <Text style={s.sub}>Tus participaciones en proyectos solares on-chain. Reclama recompensas proporcionales depositadas por el creador.</Text>

      {!wallet.account ? <Notice danger>Conecta una wallet (Profile → Conectar) para ver tu portfolio.</Notice> : null}
      {loading && <Text style={s.muted}>Cargando participaciones…</Text>}
      {error && <Notice danger>{error}</Notice>}
      {claimResult && <Notice success={claimResult.includes("✓")}>{claimResult}</Notice>}

      {items.length === 0 && !loading && wallet.account && (
        <View style={s.emptyCard}>
          <Text style={s.muted}>Sin participaciones todavía.</Text>
          <Text style={s.mutedSmall}>Compra participación en un proyecto desde Explore.</Text>
        </View>
      )}

      {items.map((it, i) => (
        <Card key={i} elevated>
          <Text style={s.projectName}>{it.project?.name ?? "Proyecto desconocido"}</Text>
          <KV k="Balance de tokens" v={it.participation.tokenBalance.toString()} />
          <KV k="Recompensas pendientes" v={`${(Number(it.participation.pendingClaim) / 1e9).toFixed(6)} SOL`} />
          <KV k="Total reclamado" v={`${(Number(it.participation.totalClaimed) / 1e9).toFixed(6)} SOL`} />
          <KV k="Proyecto PDA" v={it.participation.project} mono />
          {Number(it.participation.pendingClaim) > 0 && (
            <Btn label={claiming === it.participation.project ? "Reclamando…" : "Reclamar recompensas"} primary
              disabled={claiming !== null} onPress={() => void claim(it.participation.project)} />
          )}
        </Card>
      ))}

      {wallet.account && <Btn label="Actualizar" ghost onPress={() => void load()} />}
    </View>
  );
}

function b64(s: string): Uint8Array {
  const chars = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/";
  const clean = s.replace(/[^A-Za-z0-9+/=]/g, ""); const out: number[] = []; let buffer = 0, bits = 0;
  for (const ch of clean) { if (ch === "=") break; const idx = chars.indexOf(ch); if (idx < 0) continue; buffer = (buffer << 6) | idx; bits += 6; if (bits >= 8) { bits -= 8; out.push((buffer >> bits) & 0xff); } }
  return new Uint8Array(out);
}

const s = StyleSheet.create({
  h1: { color: C.text, fontSize: 22, fontWeight: "700", fontFamily: "SpaceGrotesk_700Bold", marginBottom: 4 },
  sub: { color: C.muted, fontSize: 13, fontFamily: "HankenGrotesk_400Regular", marginBottom: 12, lineHeight: 19 },
  emptyCard: { backgroundColor: C.surface, borderWidth: 1, borderColor: C.border, borderRadius: 12, padding: 24, alignItems: "center", borderStyle: "dashed" },
  projectName: { color: C.text, fontSize: 16, fontWeight: "700", fontFamily: "SpaceGrotesk_700Bold", marginBottom: 8 },
  muted: { color: C.muted, fontSize: 13, fontFamily: "HankenGrotesk_400Regular", marginTop: 4 },
  mutedSmall: { color: C.mutedLight, fontSize: 11, fontFamily: "HankenGrotesk_400Regular", marginTop: 2 },
});
