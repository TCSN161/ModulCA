/**
 * 5.38: every dimension of the garden sketch with its source, m.
 *
 * Neufert = Neufert, "Architects' Data", 4th ed. (EN), printed page numbers.
 * OWN = our assumption, not sourced and not reviewed by a landscape architect.
 * CC = Romanian Civil Code art. 613: trees at least 2 m from the boundary,
 *      except those under 2 m high, plantations and hedges. Local rules may ask
 *      for more: the sketch is indicative.
 */
export interface Dim { m: number; source: string }
const dim = (m: number, source: string): Dim => ({ m, source });
const OWN = "OWN: our assumption";

export const DIMS = {
  mainPathW: dim(1.5, "Neufert p. 382: separate footpath ≥ 1.50"),
  tightPathW: dim(1.2, OWN + " (main path on a tight plot)"),
  gardenPathW: dim(0.9, OWN + " (one person; same as main circulation indoors, R1 GEN-06)"),
  landing: dim(1.5, "Neufert p. 23: movement area 1.50 × 1.50 outside"),
  parkingW: dim(2.5, "Neufert p. 390: standard parking space 2.50 wide"),
  parkingL: dim(5, "Neufert p. 390: parking space 5.00 long"),
  tableL: dim(1.9, "Neufert p. 155: sitting group with table, 1.90 long"),
  tableD: dim(1, "Neufert p. 155: sitting group with table, 1.00 deep"),
  loungerL: dim(2, "Neufert p. 155: reclining chair 2.00 × 0.70"),
  loungerW: dim(0.7, "Neufert p. 155: reclining chair 2.00 × 0.70"),
  seatL: dim(4.2, "Neufert p. 155: open-air area 4.20 × 2.10 for 5–6 people"),
  seatD: dim(3, OWN + " (the 2.10 depth of Neufert p. 155 plus room to walk behind the chairs)"),
  loungeL: dim(3.5, "Neufert p. 155: loggia part with recliners ≥ 3.50 × 2.10"),
  loungeD: dim(2.4, OWN + " (≥ 2.10 of Neufert p. 155)"),
  treeSmallToBuilding: dim(4, "Neufert p. 382: small-crowned tree to buildings ≥ 4.00"),
  treeLargeToBuilding: dim(6, "Neufert p. 382: broad-crowned tree to buildings ≥ 6.00"),
  treeSmallToBoundary: dim(2, "CC (stricter than the 1.50 of Neufert p. 438)"),
  treeLargeToBoundary: dim(3, "Neufert p. 438: large trees 3.00 from the neighbour"),
  fruitTreeSpacing: dim(4, "Neufert p. 437: planting pattern 4 × 4 m"),
  hedgeToBoundary: dim(0.5, "Neufert p. 438: hedge up to 2.00 m high, 0.50 from the neighbour"),
  treeToPaving: dim(0.8, OWN + " (trunk to the edge of a path or sitting area)"),
  hedgeW: dim(0.5, OWN), hedgeH: dim(1.5, OWN), frontHedgeH: dim(0.9, OWN + " (low toward the gate, welcoming)"),
  screenH: dim(1.8, OWN + " (eye level covered)"),
  gateW: dim(1.2, OWN), gateFromCorner: dim(2, OWN),
  bedW: dim(1, OWN), vegW: dim(1.2, OWN + " (reachable from both sides)"), vegL: dim(2.4, OWN), vegGap: dim(0.6, OWN),
  play: dim(4, OWN), sandpit: dim(1.6, OWN),
  lightEvery: dim(4, OWN), lightH: dim(0.6, OWN),
  // 5.39: recommended elements (extras.ts)
  deckW: dim(2.8, OWN + " (one module wall, 3.00, less a margin)"), deckD: dim(2.4, OWN + " (≥ 2.10 of Neufert p. 155)"),
  deckMinW: dim(2.1, "Neufert p. 155: smallest side of an open-air area, 2.10"), deckMinD: dim(1.8, OWN + " (bench, small table and a way past)"),
  pergolaH: dim(2.3, OWN + " (head room, below the 2.50 of the low module)"), pergolaSlat: dim(0.4, OWN),
  cornerDeck: dim(3.3, OWN + " (table for six, 1.80 × 0.90, with chairs and a way round)"), slat: dim(0.045, OWN), cornerScreen: dim(1.6, OWN + " (half the deck side: the table stays in view)"), slatGap: dim(0.065, OWN + " (one sees through)"),
  barrel: dim(0.6, OWN + " (garden barrel of about 200 l)"), barrelH: dim(0.9, OWN),
  wallClear: dim(0.3, OWN + " (path edge to a wall it runs along)"),
  /** How far from the house the garden is arranged on a large plot. */
  zone: dim(16, OWN), examplePlotHouseW: dim(22, OWN), examplePlotHouseD: dim(30, OWN),
  examplePlotAnnexW: dim(16, OWN), examplePlotAnnexD: dim(20, OWN), examplePlotMargin: dim(8, OWN),
} satisfies Record<string, Dim>;

/** Plain numbers for the generator. */
export const D = Object.fromEntries(Object.entries(DIMS).map(([k, v]) => [k, v.m])) as Record<keyof typeof DIMS, number>;
