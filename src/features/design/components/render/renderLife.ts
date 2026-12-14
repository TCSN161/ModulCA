/**
 * 1.08: life in the renders. One small everyday scene that fits the garden, the
 * light or the room, in place of a bare "people in the garden".
 *
 * Rules from the trials of 14 Dec 2026: few figures (the engine still doubles
 * a pet or a person now and then, also with the number written out), busy with something, nobody looks at the
 * camera, beside the building and not in front of the door. Bathroom and sauna
 * stay without people.
 */
import type { GardenStyle } from "@/features/site-layout/types";
import type { LightingMode } from "./renderConstants";
import type { RenderView } from "./viewPrompt";

type Text = Record<"ro" | "en" | "nl", string>;
export interface LifeScene { prompt: string; label: Text }

const scene = (prompt: string, ro: string, en: string, nl: string): LifeScene => ({ prompt, label: { ro, en, nl } });

const BALLOONS = scene("two children run across the lawn with colourful balloons, one parent watches from the bench, one small dog follows them",
  "Doi copii cu baloane, un părinte și un câine", "Two children with balloons, a parent and a dog", "Twee kinderen met ballonnen, een ouder en een hond");
const BALL = scene("one child plays with a ball and one dog on the lawn",
  "Un copil se joacă cu mingea și cu un câine", "A child plays with a ball and a dog", "Een kind speelt met een bal en een hond");
const GARDENING = scene("one parent and one child water the plants together, one cat lies in the sun",
  "Un părinte și un copil udă plantele, o pisică stă la soare", "A parent and a child water the plants, a cat in the sun", "Een ouder en een kind geven de planten water, een kat in de zon");
const WALK = scene("one person with a mug walks on the path, one golden retriever beside them",
  "Un om cu o cană și un câine, pe alee", "A person with a mug and a dog on the path", "Iemand met een mok en een hond op het pad");
const COFFEE = scene("two adults sit and talk over coffee on the terrace, one cat sits on the path",
  "Doi adulți la cafea pe terasă, o pisică pe alee", "Two adults having coffee on the terrace, a cat on the path", "Twee volwassenen aan de koffie op het terras, een kat op het pad");
const READING = scene("one person reads a book on the terrace, one dog sleeps beside them",
  "Un om citește pe terasă, un câine doarme alături", "A person reads on the terrace, a dog sleeps nearby", "Iemand leest op het terras, een hond slaapt ernaast");
const DINNER = scene("three friends sit and laugh at a candle-lit table on the terrace, one cat sits on the path",
  "Trei prieteni la masă, la lumânări, o pisică pe alee", "Three friends at a candle-lit table, a cat on the path", "Drie vrienden aan tafel bij kaarslicht, een kat op het pad");
const EVENING_IN = scene("one person is seen through the window in the warm light inside, one dog lies on the step",
  "Un om în lumina caldă dinăuntru, un câine pe treaptă", "A person in the warm light inside, a dog on the step", "Iemand in het warme licht binnen, een hond op de stoep");

const GARDEN_DAY: Record<GardenStyle, LifeScene[]> = {
  natural: [WALK, GARDENING, READING],
  modern: [COFFEE, READING, WALK],
  family: [BALLOONS, BALL, GARDENING],
};

const SOFA = scene("one parent and one child read a book together on the sofa, one cat sleeps beside them",
  "Un părinte și un copil citesc, o pisică doarme", "A parent and a child read, a cat sleeps", "Een ouder en een kind lezen, een kat slaapt");
const COOKING = scene("one adult and one child cook together at the counter",
  "Un adult și un copil gătesc împreună", "An adult and a child cook together", "Een volwassene en een kind koken samen");
const AT_WORK = scene("one person works at the desk, seen from the side, one cat sits by the window",
  "Un om lucrează la birou, o pisică la geam", "A person works at the desk, a cat by the window", "Iemand werkt aan het bureau, een kat bij het raam");
const PAINTING = scene("one person works at the table with tools in hand, seen from the side",
  "Un om lucrează la masă", "A person works at the table", "Iemand werkt aan de tafel");
const QUIET = scene("one person reads by the window, one cat sleeps nearby",
  "Un om citește la geam, o pisică doarme", "A person reads by the window, a cat sleeps", "Iemand leest bij het raam, een kat slaapt");
const TALK = scene("two adults sit and talk over tea",
  "Doi adulți stau de vorbă la un ceai", "Two adults talk over tea", "Twee volwassenen praten bij de thee");

const ROOM: Record<string, LifeScene[]> = {
  living: [SOFA, TALK, QUIET],
  "garden-lounge": [TALK, SOFA],
  terrace: [COFFEE, READING],
  gazebo: [COFFEE, READING],
  kitchen: [COOKING, TALK],
  "summer-kitchen": [COOKING, TALK],
  bedroom: [QUIET],
  office: [AT_WORK],
  "garden-office": [AT_WORK, TALK],
  "artist-studio": [PAINTING],
  workshop: [PAINTING],
  bathroom: [],
  sauna: [],
  storage: [],
  hallway: [],
};

export interface LifeInput {
  view: RenderView;
  lighting: LightingMode;
  garden?: GardenStyle | null;
  /** Room of an interior view. */
  roomType?: string;
}

/** The scenes that fit this picture; empty = better without people. */
export function lifeScenes(i: LifeInput): LifeScene[] {
  if (i.view === "interior") return ROOM[i.roomType ?? ""] ?? [QUIET];
  if (i.view === "upload") return [TALK];
  if (i.view === "overview") return i.roomType ? ROOM[i.roomType] ?? [QUIET] : [SOFA];
  if (i.lighting !== "daylight") return [DINNER, EVENING_IN];
  return GARDEN_DAY[i.garden ?? "natural"];
}

/** From above the people would cover the plan; an own photo is left as it is. */
export const lifeByDefault = (view: RenderView) => view !== "overview" && view !== "upload";

export const lifeWords = (s: LifeScene) => `Candid everyday life, nobody looks at the camera: ${s.prompt}, nobody else.`;
