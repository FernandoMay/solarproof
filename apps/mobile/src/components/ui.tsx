import React from "react";
import { View, Text, TouchableOpacity, StyleSheet, Platform } from "react-native";

// NikoSun design tokens (adapted from https://niko-sun.netlify.app/)
// Light theme, emerald primary, amber accent, orange tertiary.
export const C = {
  // Surfaces
  bg: "#f8fafc",        // slate-50
  surface: "#ffffff",   // white
  surface2: "#f1f5f9",  // slate-100
  // Text
  text: "#0f172a",      // slate-900
  textSecondary: "#334155", // slate-700
  muted: "#64748b",     // slate-500
  mutedLight: "#94a3b8",// slate-400
  // Primary (emerald)
  primary: "#059669",   // emerald-600
  primaryDark: "#047857", // emerald-700
  primaryLight: "#10b981", // emerald-500
  primaryBg: "#ecfdf5", // emerald-50
  primaryBorder: "#a7f3d0", // emerald-200
  primaryText: "#065f46", // emerald-800
  // Secondary (amber)
  amber: "#d97706",     // amber-600
  amberLight: "#f59e0b", // amber-500
  amberBg: "#fffbeb",   // amber-50
  amberBorder: "#fde68a", // amber-200
  amberText: "#92400e", // amber-800
  // Tertiary (orange)
  orange: "#ea580c",    // orange-600
  orangeBg: "#fff7ed",  // orange-50
  orangeBorder: "#fed7aa", // orange-200
  orangeText: "#9a3412", // orange-800
  // Borders
  border: "#e2e8f0",    // slate-200
  borderLight: "#f1f5f9", // slate-100
  // Status
  ok: "#059669",
  bad: "#dc2626",       // red-600
  badBg: "#fef2f2",     // red-50
  badBorder: "#fecaca",  // red-200
  warn: "#d97706",
  // Shadows
  shadow: "rgba(15,23,42,0.08)",
  shadowMd: "rgba(15,23,42,0.12)",
};

// Font families (loaded via expo-google-fonts in App.tsx)
export const F = {
  display: "SpaceGrotesk_700Bold",
  displayMedium: "SpaceGrotesk_500Medium",
  body: "HankenGrotesk_400Regular",
  bodyMedium: "HankenGrotesk_500Medium",
  bodySemiBold: "HankenGrotesk_600SemiBold",
  mono: "JetBrainsMono_400Regular",
  monoMedium: "JetBrainsMono_500Medium",
  monoBold: "JetBrainsMono_600SemiBold",
};

// Fallback fonts if Google Fonts not loaded
export const F_FALLBACK = Platform.select({
  ios: { display: "System", body: "System", mono: "Menlo" },
  android: { display: "sans-serif-medium", body: "sans-serif", mono: "monospace" },
  default: { display: "sans-serif", body: "sans-serif", mono: "monospace" },
})!;

export function Badge({ label, kind = "muted" }: { label: string; kind?: "ok" | "bad" | "warn" | "muted" | "amber" | "orange" }) {
  const styles: Record<string, { bg: string; border: string; color: string }> = {
    ok: { bg: C.primaryBg, border: C.primaryBorder, color: C.primaryText },
    bad: { bg: C.badBg, border: C.badBorder, color: C.bad },
    warn: { bg: C.amberBg, border: C.amberBorder, color: C.amberText },
    muted: { bg: C.surface2, border: C.border, color: C.muted },
    amber: { bg: C.amberBg, border: C.amberBorder, color: C.amberText },
    orange: { bg: C.orangeBg, border: C.orangeBorder, color: C.orangeText },
  };
  const st = styles[kind] || styles.muted;
  return (
    <View style={[s.badge, { backgroundColor: st.bg, borderColor: st.border }]}>
      <Text style={[s.badgeText, { color: st.color }]}>{label.toUpperCase()}</Text>
    </View>
  );
}

export function Btn({ label, onPress, disabled, ghost, primary, small }: {
  label: string; onPress: () => void; disabled?: boolean; ghost?: boolean; primary?: boolean; small?: boolean;
}) {
  const isPrimary = primary || !ghost;
  return (
    <TouchableOpacity
      onPress={onPress}
      disabled={disabled}
      activeOpacity={0.7}
      style={[
        isPrimary ? s.btnPrimary : s.btnGhost,
        small && s.btnSmall,
        disabled && { opacity: 0.5 },
      ]}
      accessibilityRole="button"
    >
      <Text style={[isPrimary ? s.btnPrimaryText : s.btnGhostText, small && s.btnSmallText]}>{label}</Text>
    </TouchableOpacity>
  );
}

export function Notice({ children, danger, success }: { children: React.ReactNode; danger?: boolean; success?: boolean }) {
  const bg = danger ? C.badBg : success ? C.primaryBg : C.amberBg;
  const border = danger ? C.badBorder : success ? C.primaryBorder : C.amberBorder;
  const leftColor = danger ? C.bad : success ? C.primary : C.amber;
  return (
    <View style={[s.notice, { backgroundColor: bg, borderColor: border, borderLeftColor: leftColor }]}>
      {typeof children === "string" ? <Text style={s.noticeText}>{children}</Text> : children}
    </View>
  );
}

export function Card({ children, elevated }: { children: React.ReactNode; elevated?: boolean }) {
  return (
    <View style={[s.card, elevated && s.cardElevated]}>
      {children}
    </View>
  );
}

export function KV({ k, v, mono }: { k: string; v: string; mono?: boolean }) {
  return (
    <View style={s.kvRow}>
      <Text style={s.kvK}>{k}</Text>
      <Text style={[s.kvV, mono && { fontFamily: F.mono }]} numberOfLines={3}>{v}</Text>
    </View>
  );
}

export function SectionHeader({ title, subtitle }: { title: string; subtitle?: string }) {
  return (
    <View style={s.sectionHeader}>
      <Text style={s.sectionTitle}>{title}</Text>
      {subtitle && <Text style={s.sectionSubtitle}>{subtitle}</Text>}
    </View>
  );
}

export function Divider() {
  return <View style={s.divider} />;
}

export const s = StyleSheet.create({
  // Badge (pill)
  badge: { borderWidth: 1, borderRadius: 999, paddingHorizontal: 8, paddingVertical: 3, alignSelf: "flex-start" },
  badgeText: { fontSize: 10, fontWeight: "700", letterSpacing: 0.5, fontFamily: F.mono },

  // Buttons
  btnPrimary: {
    backgroundColor: C.primary, paddingVertical: 12, paddingHorizontal: 20, borderRadius: 8,
    alignItems: "center", marginTop: 8,
    shadowColor: C.primary, shadowOffset: { width: 0, height: 2 }, shadowOpacity: 0.2, shadowRadius: 4, elevation: 2,
  },
  btnPrimaryText: { color: "#ffffff", fontWeight: "600", fontSize: 14, fontFamily: F.bodySemiBold },
  btnGhost: {
    backgroundColor: C.surface, borderWidth: 1, borderColor: C.border, paddingVertical: 12, paddingHorizontal: 20,
    borderRadius: 8, alignItems: "center", marginTop: 8,
  },
  btnGhostText: { color: C.textSecondary, fontWeight: "600", fontSize: 14, fontFamily: F.bodySemiBold },
  btnSmall: { paddingVertical: 8, paddingHorizontal: 14, marginTop: 4 },
  btnSmallText: { fontSize: 12 },

  // Notice
  notice: {
    borderWidth: 1, borderLeftWidth: 3, borderRadius: 8, padding: 12, marginVertical: 8,
  },
  noticeText: { color: C.muted, fontSize: 13, lineHeight: 19, fontFamily: F.body },

  // Card
  card: {
    backgroundColor: C.surface, borderWidth: 1, borderColor: C.border, borderRadius: 12, padding: 16,
    marginBottom: 12, shadowColor: C.shadow, shadowOffset: { width: 0, height: 2 }, shadowOpacity: 1, shadowRadius: 6, elevation: 2,
  },
  cardElevated: {
    shadowColor: C.shadowMd, shadowOffset: { width: 0, height: 4 }, shadowOpacity: 1, shadowRadius: 12, elevation: 4,
  },

  // KV
  kvRow: { flexDirection: "row", justifyContent: "space-between", paddingVertical: 6, gap: 10, borderBottomWidth: 1, borderBottomColor: C.borderLight },
  kvK: { color: C.muted, fontSize: 12, flex: 1, fontFamily: F.mono, textTransform: "uppercase", letterSpacing: 0.3 },
  kvV: { color: C.text, fontSize: 13, flex: 1.6, textAlign: "right", fontFamily: F.body },

  // Section header
  sectionHeader: { marginBottom: 12, marginTop: 8 },
  sectionTitle: { color: C.text, fontSize: 20, fontWeight: "700", fontFamily: F.display },
  sectionSubtitle: { color: C.muted, fontSize: 13, marginTop: 2, fontFamily: F.body },

  // Divider
  divider: { height: 1, backgroundColor: C.border, marginVertical: 12 },
});
