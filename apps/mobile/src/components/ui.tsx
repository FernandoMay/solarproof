import React from "react";
import { View, Text, TouchableOpacity, StyleSheet } from "react-native";

export const C = {
  bg: "#0b1220", panel: "#111a2e", panel2: "#0f172a", text: "#e5e7eb", muted: "#94a3b8",
  line: "#1f2937", emerald: "#059669", emeraldDark: "#04130d", orange: "#ea580c", amber: "#d97706",
  ok: "#10b981", bad: "#ef4444", warn: "#f59e0b",
};

export function Badge({ label, kind = "muted" }: { label: string; kind?: "ok" | "bad" | "warn" | "muted" }) {
  const color = kind === "ok" ? C.ok : kind === "bad" ? C.bad : kind === "warn" ? C.warn : C.muted;
  return <View style={[s.badge, { borderColor: color }]}><Text style={[s.badgeText, { color }]}>{label}</Text></View>;
}

export function Btn({ label, onPress, disabled, ghost }: { label: string; onPress: () => void; disabled?: boolean; ghost?: boolean }) {
  return (
    <TouchableOpacity onPress={onPress} disabled={disabled} style={[ghost ? s.btnGhost : s.btn, disabled && { opacity: 0.5 }]} accessibilityRole="button">
      <Text style={ghost ? s.btnGhostText : s.btnText}>{label}</Text>
    </TouchableOpacity>
  );
}

export function Notice({ children, danger }: { children: React.ReactNode; danger?: boolean }) {
  return <View style={[s.notice, danger && { borderLeftColor: C.bad, backgroundColor: "rgba(239,68,68,0.08)" }]}>{typeof children === "string" ? <Text style={s.noticeText}>{children}</Text> : children}</View>;
}

export function Card({ children }: { children: React.ReactNode }) { return <View style={s.card}>{children}</View>; }
export function KV({ k, v }: { k: string; v: string }) {
  return <View style={s.kvRow}><Text style={s.kvK}>{k}</Text><Text style={s.kvV} numberOfLines={2}>{v}</Text></View>;
}
export const s = StyleSheet.create({
  badge: { borderWidth: 1, borderRadius: 999, paddingHorizontal: 8, paddingVertical: 3, alignSelf: "flex-start" },
  badgeText: { fontSize: 11, fontWeight: "700", textTransform: "uppercase" },
  btn: { backgroundColor: C.emerald, padding: 14, borderRadius: 12, alignItems: "center", marginTop: 12 },
  btnText: { color: C.emeraldDark, fontWeight: "800", fontSize: 15 },
  btnGhost: { borderWidth: 1, borderColor: C.line, padding: 14, borderRadius: 12, alignItems: "center", marginTop: 12 },
  btnGhostText: { color: C.text, fontWeight: "600" },
  notice: { borderWidth: 1, borderColor: C.line, borderLeftWidth: 3, borderLeftColor: C.amber, backgroundColor: "rgba(245,158,11,0.08)", padding: 12, borderRadius: 8, marginVertical: 8 },
  noticeText: { color: C.muted, fontSize: 13 },
  card: { backgroundColor: C.panel, borderWidth: 1, borderColor: C.line, borderRadius: 14, padding: 14, marginBottom: 12 },
  kvRow: { flexDirection: "row", justifyContent: "space-between", paddingVertical: 5, gap: 10 },
  kvK: { color: C.muted, fontSize: 13, flex: 1 },
  kvV: { color: C.text, fontSize: 13, flex: 1.4, textAlign: "right" },
});
