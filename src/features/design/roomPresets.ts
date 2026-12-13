/**
 * 2.23: kitchens and bedrooms redrawn after R14 §10–11
 * (docs/research/2026-12-12-R14-principii-amplasare-camere.md). Same frame as
 * layouts.ts: metres, interior 0.25–2.75, north up. Comments: room frame, cm.
 *
 *  - Kitchen: ≥ 60 of worktop between sink and hob, ≥ 30 on both sides of the
 *    hob, 120 in front of the worktop (Neufert p. 149), ≥ 40 beside the fridge.
 *    The under-counter fridge has worktop on top, so a full kitchen fits on
 *    one 250 wall.
 *  - Bedroom for two: bed 140 × 200, wardrobe 60 × 100 (Neufert p. 158–159).
 *
 * The kitchens they replace keep their old ids (RETIRED_PRESETS): a saved
 * project shows the furniture it was saved with.
 */
import type { LayoutPreset, PresetText } from "./layouts";

const CABINET = "#E8E0D0", WOOD = "#C4A882", BED = "#8B7355", WARDROBE = "#A0926B";

const preset = (id: string, name: PresetText, about: PresetText, rest: Omit<LayoutPreset, "id" | "label" | "description" | "tier">): LayoutPreset =>
  ({ id, label: name.en, description: about.en, name, about, tier: "free", ...rest });

/** Replaced in 2.23, "type/id": still drawn for projects that use them, no longer offered or chosen. */
export const RETIRED_PRESETS = ["kitchen/l-shape", "kitchen/galley", "kitchen/island", "kitchen/u-shape"];

export const ROOM_PRESETS: Record<string, LayoutPreset[]> = {
  living: [
    preset("lounge-corner",
      { ro: "Canapea de 2 în colț", en: "Two-Seat Sofa in the Corner", nl: "Tweezitsbank in de hoek" },
      {
        ro: "Canapea de 150 cm într-un colț și măsuță: pentru un living cu uși pe trei laturi",
        en: "150 cm sofa in one corner and a coffee table: for a living room with doors on three sides",
        nl: "Bank van 150 cm in een hoek en een salontafel: voor een woonkamer met deuren aan drie kanten",
      },
      {
        furniture: [
          // 100–250 × 0–80; the corner west of it stays free for a door
          { id: "sofa", label: "Sofa", x: 1.25, z: 0.25, width: 1.5, depth: 0.8, height: 0.8, color: "#7A8B8B" },
          { id: "coffee-table", label: "Coffee Table", x: 1.65, z: 1.4, width: 0.7, depth: 0.4, height: 0.4, color: WOOD },
        ],
      }),
  ],
  kitchen: [
    preset("one-wall",
      { ro: "Pe un perete, cu masă", en: "One Wall with Table", nl: "Eén wand met tafel" },
      {
        ro: "Plită, chiuvetă și frigider sub blat pe un singur perete, masă de 2 în față",
        en: "Hob, sink and under-counter fridge on one wall, table for 2 opposite",
        nl: "Kookplaat, spoelbak en onderbouwkoelkast aan één wand, tafel voor 2 ertegenover",
      },
      {
        door: { position: "left" },
        furniture: [
          { id: "counter-left", label: "Left Counter", x: 0.25, z: 0.25, width: 0.3, depth: 0.6, height: 0.9, color: CABINET },
          { id: "stove", label: "Stove", x: 0.55, z: 0.25, width: 0.6, depth: 0.6, height: 0.9, color: "#D8D8D8" },
          // filler panel, then the 55 × 58 × 85 fridge of the catalogue: 60 of worktop from hob to sink
          { id: "filler", label: "Back Counter", x: 1.15, z: 0.25, width: 0.05, depth: 0.6, height: 0.9, color: CABINET },
          { id: "fridge", label: "Under-counter Fridge", x: 1.2, z: 0.25, width: 0.55, depth: 0.58, height: 0.85, color: "#F5F5F5" },
          { id: "sink", label: "Kitchen Sink", x: 1.75, z: 0.25, width: 0.6, depth: 0.6, height: 0.9, color: CABINET },
          { id: "counter-right", label: "Right Counter", x: 2.35, z: 0.25, width: 0.4, depth: 0.6, height: 0.9, color: CABINET },
          // 100–250 × 180–250: the door in the left corner opens beside the chair
          { id: "table", label: "Dining Table", x: 1.6, z: 2.05, width: 0.8, depth: 0.7, height: 0.75, color: BED },
          { id: "chair-w", label: "Chair", x: 1.25, z: 2.21, width: 0.35, depth: 0.38, height: 0.82, color: "#555555", facing: "east" },
          { id: "chair-e", label: "Chair", x: 2.4, z: 2.21, width: 0.35, depth: 0.38, height: 0.82, color: "#555555", facing: "west" },
        ],
      }),
    preset("l-table",
      { ro: "În L, cu masă de 2", en: "L-Shape with Table", nl: "L-vorm met tafel" },
      {
        ro: "Blat în L cu frigider înalt, masă de 2 la perete, 120 cm între ele",
        en: "L-shaped worktop with a tall fridge, table for 2 on the wall, 120 cm between them",
        nl: "L-vormig werkblad met hoge koelkast, tafel voor 2 aan de wand, 120 cm ertussen",
      },
      {
        needsSolidWall: ["east", "south"],
        furniture: [
          { id: "counter-left", label: "Left Counter", x: 0.95, z: 0.25, width: 0.2, depth: 0.6, height: 0.9, color: CABINET },
          { id: "sink", label: "Kitchen Sink", x: 1.15, z: 0.25, width: 0.6, depth: 0.6, height: 0.9, color: CABINET },
          { id: "counter-back", label: "Back Counter", x: 1.75, z: 0.25, width: 0.4, depth: 0.6, height: 0.9, color: CABINET },
          { id: "corner", label: "Corner Cabinet", x: 2.15, z: 0.25, width: 0.6, depth: 0.6, height: 0.9, color: CABINET },
          { id: "counter-corner", label: "Side Counter", x: 2.15, z: 0.85, width: 0.6, depth: 0.3, height: 0.9, color: CABINET, facing: "west" },
          { id: "stove", label: "Stove", x: 2.15, z: 1.15, width: 0.6, depth: 0.6, height: 0.9, color: "#D8D8D8", facing: "west" },
          { id: "counter-right", label: "Side Counter", x: 2.15, z: 1.75, width: 0.6, depth: 0.4, height: 0.9, color: CABINET, facing: "west" },
          { id: "fridge", label: "Fridge", x: 2.15, z: 2.15, width: 0.6, depth: 0.6, height: 1.85, color: "#C0C0C0", facing: "west" },
          { id: "table", label: "Dining Table", x: 0.25, z: 1.15, width: 0.7, depth: 0.8, height: 0.75, color: BED, facing: "east" },
          { id: "chair-n", label: "Chair", x: 0.4, z: 0.74, width: 0.41, depth: 0.41, height: 0.82, color: "#555555" },
          { id: "chair-s", label: "Chair", x: 0.4, z: 1.95, width: 0.41, depth: 0.41, height: 0.82, color: "#555555", facing: "north" },
        ],
      }),
    preset("two-walls",
      { ro: "Două fronturi", en: "Two Runs", nl: "Twee werkbladen" },
      {
        ro: "Chiuveta și frigiderul pe un perete, plita cu blat pe ambele laturi pe celălalt, 130 cm între ele",
        en: "Sink and fridge on one wall, hob with worktop on both sides on the other, 130 cm between them",
        nl: "Spoelbak en koelkast aan de ene wand, kookplaat met werkblad aan beide zijden aan de andere, 130 cm ertussen",
      },
      {
        needsSolidWall: ["north", "west"],
        furniture: [
          { id: "fridge", label: "Fridge", x: 0.25, z: 0.25, width: 0.6, depth: 0.6, height: 1.85, color: "#C0C0C0", facing: "east" },
          { id: "counter-fridge", label: "Left Counter", x: 0.25, z: 0.85, width: 0.6, depth: 0.4, height: 0.9, color: CABINET, facing: "east" },
          { id: "sink", label: "Kitchen Sink", x: 0.25, z: 1.25, width: 0.6, depth: 0.6, height: 0.9, color: CABINET, facing: "east" },
          { id: "counter-left", label: "Left Counter", x: 0.25, z: 1.85, width: 0.6, depth: 0.9, height: 0.9, color: CABINET, facing: "east" },
          { id: "counter-hob", label: "Right Counter", x: 2.15, z: 0.25, width: 0.6, depth: 0.4, height: 0.9, color: CABINET, facing: "west" },
          { id: "stove", label: "Stove", x: 2.15, z: 0.65, width: 0.6, depth: 0.6, height: 0.9, color: "#D8D8D8", facing: "west" },
          { id: "counter-right", label: "Right Counter", x: 2.15, z: 1.25, width: 0.6, depth: 1.5, height: 0.9, color: CABINET, facing: "west" },
        ],
      }),
    preset("u-window",
      { ro: "În U, sub fereastră", en: "U-Shape by the Window", nl: "U-vorm onder het raam" },
      {
        ro: "Blat în U: chiuveta sub fereastră, plita și frigiderul sub blat pe laturi, cu blat între ele",
        en: "U-shaped worktop: sink under the window, hob and under-counter fridge on the sides, worktop between them",
        nl: "U-vormig werkblad: spoelbak onder het raam, kookplaat en onderbouwkoelkast opzij, werkblad ertussen",
      },
      {
        furniture: [
          { id: "corner-w", label: "Corner Cabinet", x: 0.25, z: 0.25, width: 0.6, depth: 0.6, height: 0.9, color: CABINET },
          { id: "counter-back-w", label: "Back Counter", x: 0.85, z: 0.25, width: 0.35, depth: 0.6, height: 0.9, color: CABINET },
          { id: "sink", label: "Kitchen Sink", x: 1.2, z: 0.25, width: 0.6, depth: 0.6, height: 0.9, color: CABINET },
          { id: "counter-back-e", label: "Back Counter", x: 1.8, z: 0.25, width: 0.35, depth: 0.6, height: 0.9, color: CABINET },
          { id: "corner-e", label: "Corner Cabinet", x: 2.15, z: 0.25, width: 0.6, depth: 0.6, height: 0.9, color: CABINET },
          { id: "counter-hob", label: "Left Counter", x: 0.25, z: 0.85, width: 0.6, depth: 0.3, height: 0.9, color: CABINET, facing: "east" },
          { id: "stove", label: "Stove", x: 0.25, z: 1.15, width: 0.6, depth: 0.6, height: 0.9, color: "#D8D8D8", facing: "east" },
          { id: "counter-left", label: "Left Counter", x: 0.25, z: 1.75, width: 0.6, depth: 0.35, height: 0.9, color: CABINET, facing: "east" },
          { id: "fridge", label: "Under-counter Fridge", x: 2.17, z: 0.85, width: 0.58, depth: 0.55, height: 0.85, color: "#F5F5F5", facing: "west" },
          { id: "counter-right", label: "Right Counter", x: 2.15, z: 1.4, width: 0.6, depth: 0.7, height: 0.9, color: CABINET, facing: "west" },
        ],
      }),
    preset("dining",
      { ro: "Loc de masă", en: "Dining Place", nl: "Eetplek" },
      {
        ro: "Masă 140 × 80 cu patru scaune, pentru al doilea modul al bucătăriei",
        en: "140 × 80 table with four chairs, for the second module of the kitchen",
        nl: "Tafel van 140 × 80 met vier stoelen, voor de tweede module van de keuken",
      },
      {
        companion: true,
        furniture: [
          { id: "table", label: "Dining Table", x: 0.8, z: 0.25, width: 1.4, depth: 0.8, height: 0.75, color: WOOD },
          { id: "chair-s1", label: "Chair", x: 1.15, z: 1.05, width: 0.35, depth: 0.4, height: 0.82, color: WOOD, facing: "north" },
          { id: "chair-s2", label: "Chair", x: 1.5, z: 1.05, width: 0.35, depth: 0.4, height: 0.82, color: WOOD, facing: "north" },
          { id: "chair-w", label: "Chair", x: 0.38, z: 0.45, width: 0.4, depth: 0.4, height: 0.82, color: WOOD, facing: "east" },
          { id: "chair-e", label: "Chair", x: 2.22, z: 0.45, width: 0.4, depth: 0.4, height: 0.82, color: WOOD, facing: "west" },
        ],
      }),
  ],
  bedroom: [
    preset("couple",
      { ro: "Pat de 140 și dulap la cap", en: "Double Bed, Wardrobe Beside", nl: "Tweepersoonsbed, kast ernaast" },
      {
        ro: "Pat 140 × 200 pe colț, dulap 60 × 100 pe același perete plin, ușa în colțul opus",
        en: "140 × 200 bed in the corner, 60 × 100 wardrobe on the same full wall, door in the opposite corner",
        nl: "Bed van 140 × 200 in de hoek, kast van 60 × 100 aan dezelfde dichte wand, deur in de hoek ertegenover",
      },
      {
        needsSolidWall: ["north", "east"],
        door: { position: "right" },
        furniture: [
          { id: "bed", label: "Double Bed", x: 0.25, z: 0.25, width: 1.4, depth: 2.0, height: 0.5, color: BED },
          { id: "wardrobe", label: "Wardrobe", x: 1.75, z: 0.25, width: 1.0, depth: 0.6, height: 2.2, color: WARDROBE },
        ],
      }),
    preset("master-bed",
      { ro: "Dormitor mare: patul", en: "Large Bedroom: Bed", nl: "Grote slaapkamer: bed" },
      {
        ro: "Pat 160 × 200 cu noptiere, pentru un dormitor din 2 module",
        en: "160 × 200 bed with nightstands, for a bedroom of 2 modules",
        nl: "Bed van 160 × 200 met nachtkastjes, voor een slaapkamer van 2 modules",
      },
      {
        companion: true,
        furniture: [
          // 60 free on the west side (BED-02) whichever side the second module is on
          { id: "bed", label: "Double Bed", x: 0.85, z: 0.25, width: 1.6, depth: 2.0, height: 0.5, color: BED },
          { id: "nightstand-w", label: "Nightstand", x: 0.44, z: 0.25, width: 0.4, depth: 0.35, height: 0.45, color: BED },
          { id: "nightstand-e", label: "Nightstand", x: 2.45, z: 0.25, width: 0.3, depth: 0.35, height: 0.45, color: BED },
        ],
      }),
    preset("master-wardrobe",
      { ro: "Dormitor mare: dulapul", en: "Large Bedroom: Wardrobe", nl: "Grote slaapkamer: kast" },
      {
        ro: "Dulap 60 × 200 pe peretele scurt, pentru al doilea modul al dormitorului",
        en: "60 × 200 wardrobe on the short wall, for the second module of the bedroom",
        nl: "Kast van 60 × 200 aan de korte wand, voor de tweede module van de slaapkamer",
      },
      {
        companion: true,
        needsSolidWall: ["north", "east"],
        furniture: [
          { id: "wardrobe-1", label: "Wardrobe", x: 2.15, z: 0.25, width: 0.6, depth: 1.0, height: 2.2, color: WARDROBE, facing: "west" },
          { id: "wardrobe-2", label: "Wardrobe", x: 2.15, z: 1.25, width: 0.6, depth: 1.0, height: 2.2, color: WARDROBE, facing: "west" },
        ],
      }),
  ],
};
