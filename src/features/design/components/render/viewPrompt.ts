/**
 * View-describing prompts for Image → Image (5.03-A, bake-off §4.2).
 *
 * The 3.06 bake-off showed the bad renders came from sending a whole-house top
 * view with a single-room prompt. The prompt must say what the picture IS
 * (cutaway axonometric, eye-level exterior, interior room, uploaded photo),
 * tell the engine to keep the camera and geometry, then add the user's style.
 */

export type RenderView = "overview" | "exterior" | "interior" | "garden" | "garden-eye" | "upload";

export interface ViewPromptInput {
  view: RenderView;
  /** Module labels, one per module (duplicates allowed, e.g. two Bedrooms). */
  moduleLabels: string[];
  /** Room shown in an interior view (the selected module). */
  roomLabel?: string;
  styleName: string;
  lighting: string;
  /** Garden view: what the sketch shows (gardenWords). */
  garden?: string;
  /** Outside, the eye was raised well above a person's height. */
  raised?: boolean;
  /** Finish details for interior views, e.g. "oak flooring", "white walls". */
  finishes?: string[];
  /** Scene with people and pets (lifeWords). */
  life?: string;
  /** Plants / other extras. */
  extras?: string[];
  /** Prompt-template suffix (magazine, cozy, …). */
  templateSuffix?: string;
}

/** "2 Bedroom, Kitchen, Bathroom": counts repeated labels, keeps first-seen order. */
export function summarizeModules(labels: string[]): string {
  const counts = new Map<string, number>();
  for (const l of labels) counts.set(l, (counts.get(l) ?? 0) + 1);
  return [...counts].map(([l, n]) => (n > 1 ? `${n} ${l}` : l)).join(", ");
}

function styleTail(i: ViewPromptInput): string {
  return [
    `${i.styleName} design style`,
    `${i.lighting} lighting`,
    ...(i.finishes ?? []),
    ...(i.extras ?? []),
    "photorealistic, architectural photography",
    i.templateSuffix ?? "",
  ].filter(Boolean).join(", ");
}

/** The geometry-keeping sentence: one per view kind, bake-off §4.2 wording. */
export function viewSentence(i: ViewPromptInput): string {
  const n = i.moduleLabels.length;
  const house = `a modular house (${n} module${n === 1 ? "" : "s"}: ${summarizeModules(i.moduleLabels)})`;
  const room = (i.roomLabel || "room").toLowerCase();
  switch (i.view) {
    case "overview":
      return n > 1
        ? `Turn this 3D cutaway axonometric of ${house} into a photorealistic architectural cutaway render, seen from above at the same angle. Keep the exact camera, the outer walls cut at the same height, every window and door opening and every furniture position.`
        : `Turn this 3D cutaway axonometric of a ${room} module into a photorealistic architectural cutaway render, seen from above at the same angle. Keep the exact camera, the walls, every window and door opening and every furniture position.`;
    case "exterior":
      return `Turn this 3D ${i.raised ? "slightly elevated" : "eye-level"} exterior view of ${house} into a photorealistic architectural exterior photograph. Keep the exact camera, the building volume, every window and door opening.`;
    case "interior":
      return `Turn this 3D view of a ${room} into a photoreal interior render; keep the exact camera, walls, openings and furniture positions.`;
    case "garden":
      return `Turn this 3D bird's-eye view of ${house} in its garden into a photorealistic aerial architectural photograph. Keep the exact camera and the place, size and shape of the building, flat roof, openings, paths and plants. ${i.garden ? `A ${i.garden}. ` : ""}Realistic plants and lawn, no other buildings, without any text or lettering.`;
    case "garden-eye":
      return `Turn this 3D ${i.raised ? "slightly elevated" : "eye-level"} view of ${house} seen from its garden into a photorealistic architectural photograph with straight vertical lines. Keep the exact camera and the place, size and shape of the building, flat roof, openings, paths and plants. ${i.garden ? `A ${i.garden}. ` : ""}Realistic plants and lawn, no other buildings, without any text or lettering.`;
    case "upload":
      return "Turn this image into a photorealistic architectural render; keep the exact camera, the walls, every opening and every furniture position.";
  }
}

/** 1.08: an empty sky looks like a computer model. Only where the sky is in the picture. */
export function skyWords(view: RenderView, lighting: string): string {
  if (view !== "exterior" && view !== "garden-eye") return "";
  if (lighting === "night") return "A night sky with a few thin clouds and stars.";
  if (lighting === "evening") return "An evening sky with soft thin clouds lit by the last light.";
  return "A natural blue sky with soft scattered white clouds.";
}

/** Full prompt: view sentence first (engines weigh the start most), then style. */
export function buildViewPrompt(i: ViewPromptInput): string {
  // 1.08: the scene goes right after "what the picture is". At the end, after the
  // sky and the garden, the engine left the people out (trials of 14 Dec 2026).
  const scene = [i.life, skyWords(i.view, i.lighting)].filter(Boolean).join(" ");
  const [what, ...keep] = viewSentence(i).split(" Keep ");
  const view = keep.length ? [what, scene, `Keep ${keep.join(" Keep ")}`] : [what, scene];
  return [...view, styleTail(i)].filter(Boolean).join(" ");
}

/** Keeps prompt text safe for the route's filters; img2img prompts are longer. */
export const IMG2IMG_PROMPT_MAX = 700;
