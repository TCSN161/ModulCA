/** One-page PDF of the quiz result, in the reader's language. Inter has ș, ț and ă (pdf/fonts.ts). */
import { Document, Page, StyleSheet, Text, View } from "@react-pdf/renderer";
import type { Locale } from "@/i18n/config";
import { PDF_FONT } from "@/features/presentation/components/pdf/fonts";
import { formatNumber } from "@/shared/lib/format";
import type { QuizProfile } from "../store";
import { BUDGET_NAMES, LAYOUT_NAMES, MATERIAL_NAMES, QUIZ_UI as T, STYLE_NAMES, nameIn } from "../i18n";

const OLIVE = "#4A5D36", INK = "#262626", GRAY = "#6B6B6B";
const TAG: Record<Locale, string> = { ro: "ro-RO", en: "en-GB", nl: "nl-NL" };

const s = StyleSheet.create({
  page: { fontFamily: PDF_FONT, fontSize: 10, color: INK, paddingBottom: 60 },
  head: { backgroundColor: OLIVE, color: "#FFFFFF", paddingHorizontal: 42, paddingVertical: 28 },
  brand: { fontSize: 22, fontWeight: 600 },
  headRow: { flexDirection: "row", justifyContent: "space-between", marginTop: 6 },
  body: { paddingHorizontal: 42, paddingTop: 26 },
  block: { marginBottom: 22 },
  h: { fontSize: 11, fontWeight: 600, marginBottom: 8, color: OLIVE },
  style: { fontSize: 18, fontWeight: 600 },
  gray: { color: GRAY },
  row: { flexDirection: "row", marginBottom: 5 },
  label: { width: 120, fontWeight: 600 },
  grid: { flexDirection: "row", flexWrap: "wrap", width: 240, marginBottom: 8 },
  cell: { width: 34, height: 34, marginRight: 6, marginBottom: 6, borderRadius: 3, backgroundColor: OLIVE, color: "#FFFFFF", alignItems: "center", justifyContent: "center" },
  foot: { position: "absolute", left: 42, right: 42, bottom: 28, borderTopWidth: 0.5, borderTopColor: "#C8C8C8", paddingTop: 8, flexDirection: "row", justifyContent: "space-between", fontSize: 8, color: GRAY },
});

export function ProfilePdf({ profile, lang, date }: { profile: QuizProfile; lang: Locale; date: Date }) {
  const num = (n: number) => formatNumber(n, TAG[lang]);
  const area = `${num(profile.grossArea)} m² ${T.gross[lang]} / ${num(profile.usableArea)} m² ${T.usable[lang]}`;
  const rows: [string, string][] = [
    [T.household[lang], String(profile.householdSize)],
    [T.modules[lang], `${profile.totalModules} (${area})`],
    [T.layout[lang], nameIn(LAYOUT_NAMES, profile.layout, lang)],
    [T.budget[lang], nameIn(BUDGET_NAMES, profile.budgetLevel, lang)],
    [T.sustainability[lang], `${profile.sustainability}/5`],
    [T.nature[lang], `${profile.biophilic}/5`],
  ];
  return (
    <Document title={`ModulCA: ${T.resultTitle[lang]}`} language={lang}>
      <Page size="A4" style={s.page}>
        <View style={s.head}>
          <Text style={s.brand}>ModulCA</Text>
          <View style={s.headRow}>
            <Text>{T.resultTitle[lang]}</Text>
            <Text>{`${T.generated[lang]} ${date.toLocaleDateString(TAG[lang])}`}</Text>
          </View>
        </View>
        <View style={s.body}>
          <View style={s.block}>
            <Text style={s.h}>{T.primaryStyle[lang]}</Text>
            <Text style={s.style}>{nameIn(STYLE_NAMES, profile.primaryStyle, lang)}</Text>
            {profile.secondaryStyles.length > 0 && (
              <Text style={[s.gray, { marginTop: 6 }]}>{`${T.influences[lang]} ${profile.secondaryStyles.map((x) => nameIn(STYLE_NAMES, x, lang)).join(", ")}`}</Text>
            )}
          </View>
          <View style={s.block}>
            <Text style={s.h}>{T.keyFigures[lang]}</Text>
            {rows.map(([label, value]) => (
              <View key={label} style={s.row}>
                <Text style={s.label}>{label}</Text>
                <Text style={s.gray}>{value}</Text>
              </View>
            ))}
          </View>
          <View style={s.block}>
            <Text style={s.h}>{T.materials[lang]}</Text>
            <Text style={s.gray}>{profile.materials.map((m) => nameIn(MATERIAL_NAMES, m, lang)).join("  ·  ")}</Text>
          </View>
          <View style={s.block}>
            <Text style={s.h}>{T.moduleEstimate[lang]}</Text>
            <View style={s.grid}>
              {Array.from({ length: profile.totalModules }, (_, i) => (
                <View key={i} style={s.cell}><Text>{i + 1}</Text></View>
              ))}
            </View>
            <Text style={s.gray}>{T.moduleNote[lang]}</Text>
          </View>
        </View>
        <View style={s.foot} fixed>
          <Text>modulca.eu</Text>
          <Text>{T.estimate[lang]}</Text>
        </View>
      </Page>
    </Document>
  );
}
