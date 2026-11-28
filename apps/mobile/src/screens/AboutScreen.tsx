import React from "react";
import { View, Text, StyleSheet, Image } from "react-native";
import { Btn, Notice, Card, KV, C, SectionHeader } from "../components/ui";

export function AboutScreen({ onBack }: { onBack: () => void }) {
  return (
    <View style={{ backgroundColor: C.bg }}>
      <Btn label="← Volver" ghost onPress={onBack} />
      <Text style={s.h1}>About / Metodología</Text>

      <Card elevated>
        <Text style={s.p}><Text style={s.bold}>NikoSun SolarProof</Text> es una experiencia Solana Mobile + Solana Devnet para descubrir proyectos solares y verificar la integridad de su evidencia. Es una nueva implementación Solana informada por el prototipo existente NikoSun Stellar; no migra balances ni claims de Stellar.</Text>
      </Card>

      <Notice>Discover. Verify. Participate. Prove. En Devnet. Sin inversión real, sin rendimiento garantizado, sin claims de propiedad legal.</Notice>

      <SectionHeader title="Qué prueba un compromiso" />
      <Card>
        <Text style={s.p}>Una wallet específica comprometió un digest SHA-256 de 32 bytes + metadata compacta en un programa Solana en una transacción específica. Con los bytes exactos del fuente puedes recomputar el digest y comparar.</Text>
      </Card>

      <SectionHeader title="Qué NO prueba" />
      <Card>
        <Text style={s.p}>Instalación física; autenticidad del documento; cifras precisas de generación/capacidad; título legal; propiedad fraccionada; derechos de inversión; rendimientos; créditos de carbono; telemetría IoT-verificada.</Text>
      </Card>

      <SectionHeader title="Estados de verificación" />
      <Card>
        <Text style={s.mono}>MATCH · MISMATCH · UNAVAILABLE · INVALID_METADATA · NOT_COMMITTED</Text>
        <Text style={s.p}>MATCH = coincidencia de integridad solamente; no certifica veracidad factual.</Text>
      </Card>

      <SectionHeader title="Etiquetas de proveniencia" />
      <Card>
        <Text style={s.p}>Creator-declared · Document-supported · Independently attested · Unknown. Los valores desconocidos se muestran como "No proporcionado", nunca como 0.</Text>
      </Card>

      <SectionHeader title="Evidencia comprometida vs verificado físicamente" />
      <Card>
        <Text style={s.mono}>Evidencia comprometida ✓{"\n"}Activo físico verificado independientemente ✕</Text>
      </Card>

      <SectionHeader title="Seguridad de wallet" />
      <Card>
        <Text style={s.p}>Conecta una wallet MWA compatible. Aprueba cada transacción. Nunca compartas seed phrases. Valida cluster + Program ID antes de firmar. Las transacciones fallidas/desconocidas nunca se reenvían a ciegas.</Text>
      </Card>

      <SectionHeader title="Partners y ecosistema" />
      <View style={s.logoRow}>
        <Image source={require("../../assets/solana-mobile-logo.jpg")} style={s.logo} resizeMode="contain" />
        <Image source={require("../../assets/dev3pack-logo.jpg")} style={s.logo} resizeMode="contain" />
      </View>
      <Text style={s.p}>Construido para Solana Mobile y Dev3pack Hackathon. Powered by Solana + Anchor.</Text>
    </View>
  );
}

const s = StyleSheet.create({
  h1: { color: C.text, fontSize: 22, fontWeight: "700", fontFamily: "SpaceGrotesk_700Bold", marginTop: 8, marginBottom: 12 },
  p: { color: C.muted, fontSize: 13, fontFamily: "HankenGrotesk_400Regular", marginTop: 4, lineHeight: 19 },
  bold: { color: C.text, fontWeight: "700", fontFamily: "HankenGrotesk_600SemiBold" },
  mono: { color: C.muted, fontSize: 12, fontFamily: "JetBrainsMono_400Regular", marginTop: 4, lineHeight: 18 },
  logoRow: { flexDirection: "row", gap: 12, alignItems: "center", justifyContent: "center", marginVertical: 8 },
  logo: { width: 120, height: 60, borderRadius: 8 },
});
