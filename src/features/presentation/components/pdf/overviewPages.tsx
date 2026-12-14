/** PDF pages: cover, description, site, floor plan, vision, module details. */
import { Text, View } from "@react-pdf/renderer";
import { chunk, pageLabel, hasPlot, MODULES_PER_DETAILS_PAGE, ROWS_PER_TABLE_PAGE } from "../../hooks/pdfPlan";
import { houseRooms, moduleOpenings } from "../../hooks/openings";
import { floorPlanDrawing, houseSize } from "../../plan/floorPlan";
import { planText, siteText } from "../../plan/planTexts";
import { GARDEN_TEXT as G } from "@/features/site-layout/text";
import { plotAreaM2, sitePlanDrawing } from "../../plan/sitePlan";
import { PlanPdf } from "./PlanPdf";
import { SlidePage } from "./SlidePage";
import { MODULE_COLORS } from "./theme";
import type { PdfCtx } from "./types";

type Pages = React.ReactNode[];

/** White sheet behind a plan (dark templates too). */
const SHEET = { backgroundColor: "#FFFFFF", borderRadius: 4, padding: 6, alignItems: "center" as const };

const wm = (c: PdfCtx) => (c.props.isFreeUser ? c.t("common.watermark") : undefined);

export function coverPages(c: PdfCtx): Pages {
  const { props: p, t, s, theme } = c;
  return [
    <SlidePage key="cover" slideLabel={c.label("cover")} s={s} watermark={wm(c)}>
      <View style={{ flex: 1, justifyContent: "center" }}>
        <View style={s.accentBar} />
        <Text style={{ ...s.title, fontSize: 36 }}>{p.projectName}</Text>
        {p.clientName ? (
          <Text style={{ ...s.subtitle, fontSize: 16 }}>{t("cover.preparedFor", { name: p.clientName })}</Text>
        ) : null}
        <Text style={s.body}>{t.date()}</Text>
        <View style={{ flexDirection: "row", gap: 24, marginTop: 32 }}>
          <View>
            <Text style={{ fontSize: 24, fontWeight: "bold", color: theme.accent }}>{p.cost.totalModules}</Text>
            <Text style={{ fontSize: 8, color: theme.text, opacity: 0.5 }}>{t("cover.modulesLabel").toUpperCase()}</Text>
          </View>
          <View>
            <Text style={{ fontSize: 24, fontWeight: "bold", color: theme.accent }}>{t.num(p.cost.totalArea)} m²</Text>
            <Text style={{ fontSize: 8, color: theme.text, opacity: 0.5 }}>{t("cover.totalArea").toUpperCase()}</Text>
          </View>
          <View>
            <Text style={{ fontSize: 24, fontWeight: "bold", color: theme.accent }}>{t.eur(p.cost.grandTotal)}</Text>
            <Text style={{ fontSize: 8, color: theme.text, opacity: 0.5 }}>{t("cover.estimate").toUpperCase()}</Text>
          </View>
        </View>
        <Text style={{ ...s.body, marginTop: 32, opacity: 0.4 }}>{t("cover.designedWith")}</Text>
      </View>
    </SlidePage>,
  ];
}

export function descriptionPages(c: PdfCtx): Pages {
  const { props: p, t, s, theme } = c;
  const roomList = t.rooms(houseRooms(p.modules));
  const styleName = p.style ? t.data(p.style.label) : t("common.defaultStyle");
  const card = (k: string, value: string, sub: string) => (
    <View style={{ ...s.card, width: "46%" }}>
      <Text style={{ fontSize: 8, color: theme.accent, fontWeight: "bold" }}>{k.toUpperCase()}</Text>
      <Text style={{ fontSize: 18, color: theme.text, fontWeight: "bold", marginTop: 4 }}>{value}</Text>
      <Text style={{ fontSize: 8, color: theme.text, opacity: 0.5, marginTop: 2 }}>{sub}</Text>
    </View>
  );
  return [
    <SlidePage key="description" slideLabel={c.label("description")} s={s} watermark={wm(c)}>
      <View style={s.accentBar} />
      <Text style={s.sectionTitle}>{t("description.title")}</Text>
      <Text style={{ ...s.body, marginTop: 16, lineHeight: 1.8 }}>
        {t("description.paragraph", {
          style: styleName.toLowerCase(), count: p.cost.totalModules, area: t.num(p.cost.totalArea),
          usable: t.num(p.cost.floorArea), rooms: roomList, finish: c.finishName.toLowerCase(),
        })}
      </Text>
      <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 12, marginTop: 24 }}>
        {card(t("description.configuration"), t("common.modules", { count: p.cost.totalModules }), roomList)}
        {card(t("description.totalArea"), `${t.num(p.cost.totalArea)} m²`, t("description.usableInterior", { usable: t.num(p.cost.floorArea) }))}
        {card(t("description.designStyle"), styleName, p.style ? t.data(p.style.tagline) : t("description.styleFallback"))}
        {card(t("description.investment"), t.eur(p.cost.grandTotal), t("description.investmentSub", {
          finish: c.finishName, perM2: t.eur(p.cost.grandTotal / (p.cost.totalArea || 1)),
        }))}
      </View>
    </SlidePage>,
  ];
}

export function sitePages(c: PdfCtx): Pages {
  const { props: p, t, s, theme } = c;
  const plot = hasPlot(p.polygon);
  const size = houseSize(p.modules);
  const row = (k: string, v: string | number) => (
    <View style={s.row}>
      <Text style={s.label}>{k}</Text>
      <Text style={s.value}>{v}</Text>
    </View>
  );
  return [
    <SlidePage key="site" slideLabel={c.label("site")} s={s} watermark={wm(c)}>
      <View style={s.accentBar} />
      <Text style={s.sectionTitle}>{t("site.title")}</Text>
      <View style={{ flexDirection: "row", gap: 20 }}>
        <View style={{ width: 460 }}>
          {/* BUG-ST26: preset land has no plot → the house footprint alone */}
          {plot ? null : <Text style={{ ...s.body, opacity: 0.6, marginBottom: 6 }}>{p.garden ? G.example[t.locale] : t("site.noPlot")}</Text>}
          <View style={SHEET}>
            <PlanPdf drawing={sitePlanDrawing(p.modules, p.polygon, p.gridRotation ?? 0, siteText(t), p.garden)} width={448} height={plot ? 370 : 340} />
          </View>
          {plot ? <Text style={{ fontSize: 7, color: theme.text, opacity: 0.6, marginTop: 6 }}>{t("site.sketchNote")}</Text> : null}
          {p.garden ? <Text style={{ fontSize: 7, color: theme.text, opacity: 0.6, marginTop: 4 }}>{G.note[t.locale]} {G.guess[t.locale]}</Text> : null}
        </View>
        <View style={{ flex: 1 }}>
          {plot ? row(t("site.location"), `${p.mapCenter.lat.toFixed(5)}, ${p.mapCenter.lng.toFixed(5)}`) : null}
          {row(t("site.terrainArea"), plot ? t("site.terrainFromMap", { area: t.num(plotAreaM2(p.polygon)) }) : t("site.terrainNone"))}
          {row(t("site.houseSize"), t("site.houseSizeValue", { w: t.num(size.w), h: t.num(size.h) }))}
          {row(t("site.totalModules"), p.cost.totalModules)}
          {row(t("site.totalArea"), `${t.num(p.cost.totalArea)} m²`)}
          {row(t("site.usable"), `${t.num(p.cost.floorArea)} m²`)}
        </View>
      </View>
    </SlidePage>,
  ];
}

export function floorplanPages(c: PdfCtx): Pages {
  const { props: p, t, s, theme } = c;
  const size = houseSize(p.modules);
  const plan = (
    <SlidePage key="floorplan" slideLabel={c.label("floorplan")} s={s} watermark={wm(c)}>
      <View style={s.accentBar} />
      <Text style={{ ...s.sectionTitle, marginBottom: 4 }}>{t("floorplan.title")}</Text>
      <Text style={{ ...s.body, opacity: 0.6, marginBottom: 6 }}>
        {t("floorplan.summary", { w: t.num(size.w), h: t.num(size.h), total: t.num(p.cost.totalArea), usable: t.num(p.cost.floorArea) })}
      </Text>
      <View style={SHEET}>
        <PlanPdf drawing={floorPlanDrawing(p.modules, planText(t))} width={730} height={395} />
      </View>
      <Text style={{ fontSize: 7, color: theme.text, opacity: 0.6, marginTop: 5 }}>{t("floorplan.key")}</Text>
    </SlidePage>
  );
  const tables = chunk(p.modules, ROWS_PER_TABLE_PAGE);
  const title = `${t("floorplan.title")}: ${t("floorplan.roomsTitle").toLowerCase()}`;
  const head = (k: string, w: string) => <Text style={{ ...s.label, fontWeight: "bold", width: w }}>{k}</Text>;
  const cell = (v: string, w: string) => <Text style={{ ...s.body, width: w }}>{v}</Text>;
  return [plan, ...tables.map((rows, pi) => (
    <SlidePage key={`floorplan-${pi}`} slideLabel={pageLabel(c.label("floorplan"), pi, tables.length)} s={s} watermark={wm(c)}>
      <View style={s.accentBar} />
      <Text style={s.sectionTitle}>{pageLabel(title, pi, tables.length)}</Text>
      <View style={{ ...s.row, borderBottomWidth: 1, marginBottom: 4 }}>
        {head(t("floorplan.colModule"), "20%")}
        {head(t("floorplan.colLayout"), "30%")}
        {head(t("floorplan.colFloor"), "22%")}
        {head(t("floorplan.colWalls"), "28%")}
      </View>
      {rows.map((m, i) => (
        <View key={i} style={s.row}>
          {cell(t.room(m), "20%")}
          {cell(t.layout(m.moduleType, m.layoutPreset), "30%")}
          {cell(t.floor(m.floorFinish), "22%")}
          {cell(t("floorplan.openings", moduleOpenings(m)), "28%")}
        </View>
      ))}
    </SlidePage>
  ))];
}

export function visionPages(c: PdfCtx): Pages {
  const { props: p, t, s, theme } = c;
  const swatches = (items: { color: string; label: string }[]) => (
    <View style={{ flexDirection: "row", gap: 12, marginBottom: 20 }}>
      {items.map((sw, i) => (
        <View key={i} style={{ alignItems: "center" }}>
          <View style={{ ...s.swatch, width: 36, height: 36, backgroundColor: sw.color }} />
          <Text style={{ fontSize: 7, color: theme.text, opacity: 0.5, marginTop: 3 }}>{t.data(sw.label)}</Text>
        </View>
      ))}
    </View>
  );
  return [
    <SlidePage key="vision" slideLabel={c.label("vision")} s={s} watermark={wm(c)}>
      <View style={s.accentBar} />
      <Text style={s.sectionTitle}>{t("vision.title")}</Text>
      {p.style ? (
        <>
          <Text style={{ ...s.title, fontSize: 22, marginBottom: 4 }}>{t.data(p.style.label)}</Text>
          <Text style={{ ...s.subtitle, marginBottom: 16 }}>{t.data(p.style.tagline)}</Text>
          <Text style={{ ...s.body, marginBottom: 20 }}>{t.data(p.style.description)}</Text>
          <Text style={{ ...s.body, fontWeight: "bold", marginBottom: 8 }}>{t("vision.palette")}</Text>
          {swatches(p.style.palette)}
          <Text style={{ ...s.body, fontWeight: "bold", marginBottom: 8 }}>{t("vision.materials")}</Text>
          {swatches(p.style.materials)}
        </>
      ) : (
        <Text style={s.body}>{t("vision.noStyle")}</Text>
      )}
    </SlidePage>,
  ];
}

export function modulePages(c: PdfCtx): Pages {
  const { props: p, t, s, theme } = c;
  // BUG-ST24: paginate (slice(0, 8) dropped the 9th module)
  const mdPages = chunk(p.modules, MODULES_PER_DETAILS_PAGE);
  const line = (txt: string) => <Text style={{ fontSize: 8, color: theme.text, opacity: 0.6 }}>{txt}</Text>;
  return mdPages.map((mods, pi) => (
    <SlidePage key={`modules-${pi}`} slideLabel={pageLabel(c.label("modules"), pi, mdPages.length)} s={s} watermark={wm(c)}>
      <View style={s.accentBar} />
      <Text style={s.sectionTitle}>{pageLabel(t("modules.title"), pi, mdPages.length)}</Text>
      <View style={s.grid}>
        {mods.map((m, i) => (
          <View key={i} style={s.card}>
            <View style={{ flexDirection: "row", alignItems: "center", marginBottom: 6 }}>
              <View style={{ width: 12, height: 12, borderRadius: 2, backgroundColor: MODULE_COLORS[m.moduleType] || "#888", marginRight: 6 }} />
              <Text style={{ fontSize: 11, fontWeight: "bold", color: theme.text }}>{t.room(m)}</Text>
            </View>
            {line(`${t("modules.type")}: ${t.moduleType(m.moduleType)}`)}
            {line(`${t("modules.layout")}: ${t.layout(m.moduleType, m.layoutPreset)}`)}
            {line(`${t("modules.floor")}: ${t.floor(m.floorFinish)} | ${t("modules.wall")}: ${t.wall(m.wallColor)}`)}
          </View>
        ))}
      </View>
    </SlidePage>
  ));
}
