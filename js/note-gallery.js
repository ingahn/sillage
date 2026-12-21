// The illustrated note gallery: one entry per drawing in js/sketches.js, with the
// catalog notes that drawing stands for. Derived from NOTE_MAP, so a drawing added
// there appears here. Labels and the accord flag are display text, not catalog data.
import { NOTE_MAP } from "./sketches.js";

const LABELS = {
  citrus: "Citrus", jasmine: "White flowers", lily: "Lily and tuberose", rose: "Rose", bells: "Lily of the valley",
  orchid: "Orchid", iris: "Iris", sprig: "Small flowers", lavender: "Lavender", herb: "Herbs", vanilla: "Vanilla",
  bean: "Tonka and coffee", dessert: "Cream and meringue", caramel: "Caramel", sugar: "Sugar", cherry: "Cherry",
  berry: "Berries", pear: "Pear", apple: "Apple", coconut: "Coconut", nut: "Nuts", wood: "Woods", grass: "Grasses and stems",
  amber: "Amber", musk: "Musk", incense: "Incense", spice: "Spices", pepper: "Pepper", sea: "Sea salt", leather: "Leather",
  chocolate: "Chocolate", leaf: "Moss and leaves", passion: "Passionfruit", truffle: "Truffle", fig: "Fig", peach: "Stone fruit",
  milk: "Milk", honey: "Honey", resin: "Resins", martini: "Rum and cognac", tropical: "Tropical fruit", tea: "Tea",
  conifer: "Conifers", cake: "Pastry", grain: "Rice and grain",
};

// Notes that are usually scent impressions built by perfumers rather than one raw material
const ACCORDS = new Set(["amber", "musk", "leather", "sea"]);

export const NOTE_GALLERY = (() => {
  const groups = new Map();
  for (const [note, key] of Object.entries(NOTE_MAP)) {
    if (!groups.has(key)) groups.set(key, []);
    groups.get(key).push(note);
  }
  return [...groups].map(([key, notes]) => ({ key, label: LABELS[key] || key, notes, accord: ACCORDS.has(key) }));
})();
