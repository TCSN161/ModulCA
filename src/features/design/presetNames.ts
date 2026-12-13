/**
 * 8.05: names of the first room presets (layouts.ts, English only) in Romanian
 * and Dutch, keyed "moduleType/presetId". Newer presets carry their own `name`.
 * Read through presetText().
 */
export const PRESET_NAMES: Record<string, { ro: string; nl: string }> = {
  "bedroom/rest": { ro: "Odihnă", nl: "Rust" },
  "bedroom/rest-120": { ro: "Odihnă, compact", nl: "Rust, compact" },
  "bedroom/workspace": { ro: "Dormitor cu birou", nl: "Slaapkamer met bureau" },
  "bedroom/social": { ro: "Canapea-pat și fotoliu", nl: "Bedbank en fauteuil" },
  "kitchen/l-shape": { ro: "Bucătărie în L", nl: "L-keuken" },
  "kitchen/galley": { ro: "Două fronturi paralele", nl: "Parallelle keuken" },
  "kitchen/island": { ro: "Cu insulă", nl: "Met kookeiland" },
  "bathroom/standard": { ro: "Standard, cu duș", nl: "Standaard, met douche" },
  "bathroom/spa": { ro: "Cu cadă și duș", nl: "Met bad en douche" },
  "bathroom/accessible": { ro: "Duș la nivelul podelei", nl: "Inloopdouche zonder drempel" },
  "living/lounge": { ro: "Zonă de relaxare", nl: "Zithoek" },
  "living/dining": { ro: "Zonă de masă", nl: "Eethoek" },
  "living/media": { ro: "Cameră media", nl: "Mediakamer" },
  "office/single": { ro: "Un birou", nl: "Eén werkplek" },
  "office/dual": { ro: "Două birouri", nl: "Twee werkplekken" },
  "office/meeting": { ro: "Cu masă de discuții", nl: "Met vergadertafel" },
  "storage/shelves": { ro: "Rafturi pe toți pereții", nl: "Wandvullende schappen" },
  "storage/workshop": { ro: "Atelier", nl: "Werkplaats" },
  "storage/utility": { ro: "Spălătorie și tehnic", nl: "Was- en technische ruimte" },
  "hallway/corridor": { ro: "Hol de trecere", nl: "Doorloopgang" },
  "hallway/entry": { ro: "Hol de intrare", nl: "Entreehal" },
  "hallway/passage": { ro: "Hol cu uși pe trei laturi", nl: "Gang met deuren aan drie zijden" },
  "hallway/gallery": { ro: "Hol cu rafturi", nl: "Gang met schappen" },
  "terrace/lounge": { ro: "Relaxare în aer liber", nl: "Loungehoek buiten" },
  "terrace/dining": { ro: "Masă în aer liber", nl: "Buiten eten" },
  "terrace/garden": { ro: "Terasă cu plante", nl: "Terras met planten" },
};
