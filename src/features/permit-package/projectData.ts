/**
 * C. Project data from the design app (modules) + the drawing set's sheet
 * list. Pure functions: no store access, so the PDF can be built in Node.
 */
import { ANNEX_TYPES } from "@/features/design/annex/annexTypes";
import { heightSpec, tallestVariant, type HeightVariant } from "@/features/design/annex/moduleHeight";
import type { ModuleConfig } from "@/features/design/store";
import type { Facing } from "@/features/design/layouts";
import { resolveDoor } from "@/features/design/door";
import { withHouseDoors } from "@/features/design/houseDoors";
import { livedInOnLow } from "./lowHeight";
import { footprint } from "@/features/design/sharedWalls";
import { isOutdoor } from "@/features/design/houseWalls";
import { MODULE_EXTERIOR_M, MODULE_INTERIOR_M } from "@/features/design/specs/moduleSpec";
import type { FoundationVariant, PackageLevel, ProjectData, SheetInfo } from "./types";

/** Module footprint: 3 × 3 m exterior, 0.25 m walls → 2.5 × 2.5 m inside (CLAUDE.md). */
export const MODULE_EXT_M = MODULE_EXTERIOR_M; // 5.18: one source (specs/moduleSpec.ts)
export const MODULE_INT_M = MODULE_INTERIOR_M;

export interface ProjectDataOptions {
  projectNo: string;
  projectTitle: string;
  foundation?: FoundationVariant;
  claddingRo?: string;
  colorRo?: string;
  electrical?: boolean;
  /** ISO date; default today. */
  date?: string;
}

/** The tallest module sets the building height (5.23: low / medium / tall). */
function projectHeight(modules: ModuleConfig[]): HeightVariant {
  return tallestVariant(modules.map((m) => m.heightVariant));
}

const SIDE_RO_LC: Record<Facing, string> = { north: "nord", south: "sud", east: "est", west: "vest" };
const STEP: Record<Facing, [number, number]> = { north: [-1, 0], south: [1, 0], west: [0, -1], east: [0, 1] };

/** 5.29: exterior doors from the door data (door.ts), e.g. "pe latura de sud, spre colțul din stânga, se deschide spre interior". */
export function entranceDoorsRo(modules: ModuleConfig[]): string[] {
  const at = new Set(modules.map((m) => `${m.row},${m.col}`));
  const out: string[] = [];
  for (const m of withHouseDoors(modules)) {
    for (const side of ["south", "east", "west", "north"] as Facing[]) {
      if (m.wallConfigs?.[side] !== "door" || at.has(`${m.row + STEP[side][0]},${m.col + STEP[side][1]}`)) continue;
      const d = resolveDoor(m, side);
      const where = d.position === "center" ? "la mijloc" : `spre colțul din ${d.position === "left" ? "stânga" : "dreapta"} (văzut din exterior)`;
      out.push(`pe latura de ${SIDE_RO_LC[side]}, ${where}, se deschide spre ${d.swing === "in" ? "interior" : "exterior"}`);
    }
  }
  return out;
}

export function buildProjectData(modules: ModuleConfig[], o: ProjectDataOptions): ProjectData {
  const rows = modules.map((m) => m.row);
  const cols = modules.map((m) => m.col);
  const gridRows = modules.length ? Math.max(...rows) - Math.min(...rows) + 1 : 0;
  const gridCols = modules.length ? Math.max(...cols) - Math.min(...cols) + 1 : 0;
  const heightVariant = projectHeight(modules);
  const h = heightSpec(heightVariant);
  const annex = ANNEX_TYPES.find((a) => a.roomType && modules.some((m) => m.moduleType === a.roomType));
  return {
    projectNo: o.projectNo,
    projectTitle: o.projectTitle,
    annexKind: annex?.kind,
    useRo: (annex?.label.ro ?? "anexă gospodărească").toLowerCase(),
    moduleCount: modules.length,
    gridCols,
    gridRows,
    heightVariant,
    foundation: o.foundation ?? "pads",
    // 5.33: shared walls on the 2.75 m pitch (sharedWalls.ts): one module 9.00 / 6.25 m² as before,
    // two in a row 17.25 / 12.50 m². Outdoor modules (terrace) keep their 2.50 × 2.50 m as before.
    builtAreaM2: footprint(modules).builtArea,
    usableAreaM2: Math.round((footprint(modules).usableArea
      + modules.filter((m) => isOutdoor(m.moduleType)).length * MODULE_INT_M * MODULE_INT_M) * 100) / 100,
    totalHeightM: h.totalM,
    clearHeightM: h.clearM,
    lowClearanceUsesRo: livedInOnLow(modules),
    entranceDoorsRo: entranceDoorsRo(modules),
    structure: "timber",
    roof: "flat",
    claddingRo: o.claddingRo ?? "lambriu exterior din lemn tratat",
    colorRo: o.colorRo ?? "lemn natur, tâmplărie gri antracit",
    electrical: o.electrical ?? true,
    date: o.date ?? new Date().toISOString().slice(0, 10),
  };
}

/** "2026-12-08" → "08.12.2026" (Romanian documents). */
export const roDate = (iso: string) => {
  const [y, m, d] = iso.split("-");
  return d && m && y ? `${d}.${m}.${y}` : iso;
};

/**
 * Drawing set of a package, in borderou order (A = arhitectură, IE = instalații electrice). `denom` from drawings/geometry setScale().
 * 5.28: the sunk low module adds A-07, the 1:10 base detail (gravel dish, drain, flashing, grating).
 * 5.30: P2+ open with A-00 plan de situație (`siteDenom`, default 1:500) and close with IE-01 when the annex has electricity.
 */
export function sheetsFor(level: PackageLevel, denom = 50, o: { sunk?: boolean; siteDenom?: number; electrical?: boolean } = {}): SheetInfo[] {
  const sc = `1:${denom}`;
  const plan: SheetInfo = { number: "A-01", titleRo: "Plan parter", scale: sc, format: "A3" };
  if (level === "P0") return [plan];
  const p2up = level !== "P1";
  // 5.31: P3 opens with the zone plan (U-01, indicative) and the existing site plan (U-02); A-00 becomes the proposed site plan.
  const p3up = level === "P3" || level === "P4";
  return [
    ...(p3up ? [
      { number: "U-01", titleRo: "Plan de încadrare în zonă", scale: "indicativ", format: "A3" } as SheetInfo,
      { number: "U-02", titleRo: "Plan de situație existent", scale: `1:${o.siteDenom ?? 500}`, format: "A3" } as SheetInfo,
    ] : []),
    ...(p2up ? [{ number: "A-00", titleRo: p3up ? "Plan de situație propus" : "Plan de situație", scale: `1:${o.siteDenom ?? 500}`, format: "A3" } as SheetInfo] : []),
    // 5.32: P4 (CATUC Anexa 2 pct. 1.5) adds the plan of the connections to the networks, on the existing site plan.
    ...(level === "P4" ? [{ number: "U-03", titleRo: "Plan de situație — branșamente și racorduri", scale: `1:${o.siteDenom ?? 500}`, format: "A3" } as SheetInfo] : []),
    plan,
    { number: "A-02", titleRo: "Plan fundare", scale: sc, format: "A3" },
    { number: "A-03", titleRo: "Secțiune transversală A-A", scale: sc, format: "A3" },
    { number: "A-04", titleRo: "Fațade Sud și Nord", scale: sc, format: "A3" },
    { number: "A-05", titleRo: "Fațade Est și Vest", scale: sc, format: "A3" },
    { number: "A-06", titleRo: "Plan acoperiș", scale: sc, format: "A3" },
    ...(o.sunk ? [{ number: "A-07", titleRo: "Detaliu bază modul îngropat", scale: "1:10", format: "A3" } as SheetInfo] : []),
    // 1.08: how the module is built (posts, frames, layers at corners, base, roof edge), same number with or without A-07.
    ...(p2up ? [
      { number: "A-08", titleRo: "Detalii în plan: colț, gol, îmbinare", scale: "1:5", format: "A3" } as SheetInfo,
      { number: "A-09", titleRo: "Detalii în secțiune: bază, grinzi, acoperiș", scale: "1:5", format: "A3" } as SheetInfo,
    ] : []),
    ...(p2up && o.electrical ? [{ number: "IE-01", titleRo: "Schemă electrică monofilară și amplasarea aparatelor", scale: sc, format: "A3" } as SheetInfo] : []),
  ];
}
