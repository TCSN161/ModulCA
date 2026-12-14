/**
 * A3 drawing set → one PDF: borderou (A4) + one A3 landscape page per sheet,
 * each with the F_01 title block and the draft stamp.
 */
import type { ReactNode } from "react";
import { Document, Page, Svg, View } from "@react-pdf/renderer";
import type { ModuleConfig } from "@/features/design/store";
import { withHouseDoors } from "@/features/design/houseDoors";
import { setScale } from "../drawings/geometry";
import { translateRo } from "../drawings/roLabels";
import { FoundationSheet, PlanSheet, RoofSheet } from "../drawings/planSheets";
import { ElevationSheet, SectionSheet } from "../drawings/viewSheets";
import { BaseDetailSheet } from "../drawings/baseDetailSheet";
import { PlanDetailSheet, SectionDetailSheet } from "../drawings/structureDetailSheets";
import { SitePlanSheet, sitePlanScale } from "../drawings/sitePlanSheet";
import { ElectricalSheet } from "../drawings/electricalSheet";
import { ZoneSheet } from "../drawings/zoneSheet";
import { packageFeederM } from "../electrical";
import { siteLayoutFor } from "../sitePlan";
import { sunkProject } from "../sunkText";
import { sheetsFor } from "../projectData";
import { titleBlockFields } from "../titleBlock";
import type { PackageInputs, SheetInfo } from "../types";
import { svgChildren } from "./svgToPdf";
import { A3_H, A3_W, MM, s, SHEET_MARGIN } from "./theme";
import { DraftStamp, TitleBlock } from "./TitleBlock";
import { Watermark } from "./Watermark";

export interface Sheet { info: SheetInfo; tree: ReactNode }

/** The drawing sheets of a package, in borderou order. */
export function drawingSheets(inp: PackageInputs, rawModules: ModuleConfig[]): Sheet[] {
  const modules = withHouseDoors(rawModules); // every sheet shows the same doors
  const denom = setScale(inp.project, inp.level);
  const props = { modules, project: inp.project, denom, level: inp.level };
  const trees: Record<string, ReactNode> = {
    "A-01": <PlanSheet {...props} />,
    "A-02": <FoundationSheet {...props} />,
    "A-03": <SectionSheet {...props} />,
    "A-04": <ElevationSheet {...props} sides={["south", "north"]} />,
    "A-05": <ElevationSheet {...props} sides={["east", "west"]} />,
    "A-06": <RoofSheet {...props} />,
    "A-07": <BaseDetailSheet />,
    "A-08": <PlanDetailSheet {...props} />,
    "A-09": <SectionDetailSheet {...props} />,
    "A-00": <SitePlanSheet inp={inp} />,
    "U-01": <ZoneSheet inp={inp} />,
    "U-02": <SitePlanSheet inp={inp} mode="existing" />,
    "U-03": <SitePlanSheet inp={inp} mode="networks" />,
    "IE-01": <ElectricalSheet modules={modules} denom={denom} feederM={packageFeederM(inp)} />,
  };
  const siteDenom = sitePlanScale(siteLayoutFor(inp));
  return sheetsFor(inp.level, denom, { sunk: sunkProject(inp.project), siteDenom, electrical: inp.project.electrical })
    .map((info) => ({ info, tree: trees[info.number] }));
}

export { translateRo };

/** Sheet frame: 20 mm binding margin on the left, 10 mm elsewhere. */
function Frame() {
  return (
    <g>
      <rect x={20} y={10} width={390} height={277} fill="none" stroke="#000" strokeWidth={0.7} />
    </g>
  );
}

/** 5.32: `phase` overrides the title-block phase (the P4 CU annexes are sheets of the "C.U." request, not of the D.T.A.C.). */
export function SheetPage({ inp, sheet, index, total, phase }: { inp: PackageInputs; sheet: Sheet; index: number; total: number; phase?: string }) {
  const f = { ...titleBlockFields(inp, sheet.info, index, total), ...(phase ? { phase } : {}) };
  return (
    <Page size={[A3_W, A3_H]} style={s.sheet}>
      <View style={{ position: "absolute", top: 0, left: 0 }}>
        <Svg width={A3_W} height={A3_H} viewBox="0 0 420 297">
          {svgChildren(<g><Frame />{sheet.tree}</g>, translateRo)}
        </Svg>
      </View>
      <View style={{ position: "absolute", right: SHEET_MARGIN, bottom: SHEET_MARGIN }}>
        <View style={{ marginBottom: 1.5 * MM }}><DraftStamp text={f.draft} /></View>
        <TitleBlock f={f} />
      </View>
      <Watermark text={inp.watermark} width={A3_W} height={A3_H} />
    </Page>
  );
}

/** Drawing set only (borderou page comes from the package document). */
export function DrawingSetDocument({ inp, modules, borderou }: { inp: PackageInputs; modules: ModuleConfig[]; borderou?: ReactNode }) {
  const sheets = drawingSheets(inp, modules);
  return (
    <Document title={`${inp.project.projectNo} — planșe`} language="ro">
      {borderou}
      {sheets.map((sh, i) => <SheetPage key={sh.info.number} inp={inp} sheet={sh} index={i} total={sheets.length} />)}
    </Document>
  );
}

