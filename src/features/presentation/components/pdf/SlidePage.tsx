import { Page, Text, View } from "@react-pdf/renderer";
import type { PdfStyles } from "./theme";

export function SlidePage({
  children,
  slideLabel,
  s,
  watermark,
}: {
  children: React.ReactNode;
  slideLabel: string;
  s: PdfStyles;
  /** Free-tier watermark text, or undefined */
  watermark?: string;
}) {
  return (
    <Page size="A4" orientation="landscape" style={s.page}>
      {children}
      <View style={s.footer}>
        <Text>{slideLabel}</Text>
        {/* BUG-ST23: real page numbers from react-pdf (the hand-counted total ignored extra pages) */}
        <Text render={({ pageNumber, totalPages }) => `${pageNumber} / ${totalPages}`} />
      </View>
      {watermark && (
        <Text style={{
          position: "absolute",
          top: "45%",
          left: "20%",
          fontSize: 48,
          color: "#000000",
          opacity: 0.04,
          transform: "rotate(-30deg)",
        }}>
          {watermark}
        </Text>
      )}
    </Page>
  );
}

