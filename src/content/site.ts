/**
 * Every word, number, link and image slot on the page lives here.
 * Swap this file per client; components read from it and nothing else.
 * Colours live in the :root block of src/app/globals.css.
 */

/** Built-in drawings (see src/lib/scenes.ts). No asset needed. */
export type SceneKind = "frames" | "lens" | "phoropter";
export type FrameShape = "round" | "square" | "cateye" | "aviator" | "panto";
/** Acetate or metal colour of a drawn frame. Values are CSS variables (--acetate-*) in globals.css. */
export type FrameFinish = "tortoise" | "black" | "crystal" | "honey" | "olive" | "rose" | "steel" | "gold";
/** Backdrop behind a drawing. Values are CSS variables (--scene-*) in globals.css. */
export type Backdrop = "mist" | "sand" | "slate" | "sage" | "blush" | "paper";

/**
 * An image slot: a real photo, or a scene drawn in code with one key light, shading and cast shadows.
 * Put photos in /public and use { type: "image", src: "/frames/aster.jpg", alt: "…" }.
 */
export type Media =
  | { type: "scene"; kind: SceneKind; shape?: FrameShape; finish?: FrameFinish; backdrop: Backdrop; alt: string; zoom?: number }
  | { type: "image"; src: string; alt: string };

export type Link = { label: string; href: string };

/**
 * Hero symbols. Each frame is a list of tokens shown side by side, made of tiny chart letters.
 * Tokens: "E>" "E<" "E^" "Ev" (tumbling E, open side), "C>" "C<" "C^" "Cv" (Landolt C, gap side),
 * or any single letter, digit or + = x (drawn in the display face).
 */
export type SymbolFrame = string[];

export type Service = {
  id: string;
  /** Short label typed under the card on hover */
  label: string;
  title: string;
  intro: string;
  body: string[];
  facts: { label: string; value: string }[];
  /** Words that drift around the open panel */
  words: string[];
  media: Media;
  /** Two pictures either side of the open panel */
  side: [Media, Media];
  /** Shows the red/green duochrome strip used in real eye exams */
  duochrome?: boolean;
};

export type Collection = {
  slug: string;
  name: string;
  material: string;
  price: string;
  href: string;
  media: Media;
};

const frames = (name: string, shape: FrameShape, finish: FrameFinish, backdrop: Backdrop): Media => ({
  type: "scene",
  kind: "frames",
  shape,
  finish,
  backdrop,
  alt: `${name}: ${finish} ${shape} frames on a ${backdrop} backdrop`,
});

export const site = {
  name: "VidaKai Optics",
  short: "VidaKai",
  tagline: "Independent optician in Porto",
  description:
    "VidaKai Optics is an independent optician and eye clinic in Porto: unhurried eye exams, frames fitted by hand and lenses cut in our own workshop.",
  timeZone: "Europe/Lisbon",
  city: "Porto",

  nav: {
    book: { label: "Book an exam", href: "#contact" },
    /** Shown in the header centre as each section reaches the top */
    sections: { hero: "Optician", story: "Optician", services: "What we do", frames: "Frame wall", manifesto: "How we work", contact: "Visit" },
  },

  hero: {
    /** The two glass words. Keep them short; each fills about half the screen width. */
    words: ["VIDAKAI", "OPTICS"],
    /** First subtitle line. The story section lifts `phrase` out of it, so it must start the line. */
    lines: ["We help you see clearly.", "Unhurried eye exams and frames fitted by hand in Porto since 2009."],
    /** Seconds each symbol frame holds */
    interval: 3,
    symbols: [
      ["E>", "E^", "E<"],
      ["C<", "Cv", "C>"],
      ["V", "K", "O"],
      ["Ev", "C^", "E>"],
      ["2", "0", "/", "2", "0"],
      ["C>", "E<", "C^"],
    ] as SymbolFrame[],
    /** Letters the symbols are built from (Sloan chart letters) */
    chartLetters: "CDHKNORSVZ",
  },

  story: {
    /** Lifted out of the first hero line, swapped from mono to the display face, then scaled to the width */
    phrase: "We help you see clearly",
    /** The word that stays and wanders. Must be one of the words in `phrase`. */
    word: "see",
  },

  services: {
    label: "What we do",
    title: "Three things, done slowly",
    hint: "Open a card",
    items: [
      {
        id: "exams",
        label: "Eye exams",
        title: "Eye exams",
        intro: "Forty-five minutes with an optometrist, never fewer.",
        body: [
          "We check how sharply you see, how your eyes work together and how healthy they are, with a photo of the back of each eye included.",
          "You leave with your prescription on paper and a plain explanation of what changed since last time.",
        ],
        facts: [
          { label: "Length", value: "45 min" },
          { label: "Price", value: "€55" },
          { label: "Retinal photo", value: "Included" },
        ],
        words: ["focus", "depth", "contrast", "colour", "pressure", "field"],
        media: { type: "scene", kind: "phoropter", backdrop: "mist", alt: "A phoropter, the instrument with rotating lenses used in eye exams" },
        side: [
          { type: "scene", kind: "lens", backdrop: "paper", alt: "A trial lens resting on paper", zoom: 1.2 },
          { type: "scene", kind: "phoropter", backdrop: "slate", alt: "A phoropter in soft light", zoom: 1.3 },
        ],
        duochrome: true,
      },
      {
        id: "frames",
        label: "Frames",
        title: "Frames",
        intro: "Around 400 frames from twelve small makers, fitted by hand.",
        body: [
          "We measure your face, adjust the bridge and arms with heat and fine pliers, and check the fit again a week later.",
          "Bring frames you already love: we can reglaze them.",
        ],
        facts: [
          { label: "Frames in store", value: "≈ 400" },
          { label: "Makers", value: "12" },
          { label: "Adjustments", value: "Free, for life" },
        ],
        words: ["acetate", "titanium", "bridge", "temple", "fit", "weight"],
        media: frames("Frames", "round", "tortoise", "sand"),
        side: [frames("Detail", "panto", "honey", "blush"), frames("Detail", "aviator", "gold", "slate")],
      },
      {
        id: "lenses",
        label: "Lenses",
        title: "Lenses",
        intro: "Cut and edged in our own workshop, usually within four days.",
        body: [
          "Single vision, varifocals, office and sports lenses, with thinner indices for strong prescriptions.",
          "If you cannot get used to new varifocals within a month, we remake them at no cost.",
        ],
        facts: [
          { label: "Usual turnaround", value: "4 days" },
          { label: "Adaptation guarantee", value: "30 days" },
          { label: "Thinnest index", value: "1.74" },
        ],
        words: ["index", "coating", "varifocal", "tint", "edge", "axis"],
        media: { type: "scene", kind: "lens", backdrop: "sage", alt: "A single spectacle lens with a soft reflection" },
        side: [
          { type: "scene", kind: "lens", backdrop: "mist", alt: "A lens catching the light", zoom: 1.35 },
          frames("Detail", "square", "crystal", "sage"),
        ],
      },
    ] as Service[],
  },

  frames: {
    label: "The frame wall",
    title: "Twelve makers on one wall",
    cta: "View collection",
    collections: [
      { slug: "aster", name: "Aster", material: "acetate", price: "€190–240", href: "#contact", media: frames("Aster", "round", "tortoise", "sand") },
      { slug: "linha", name: "Linha", material: "titanium", price: "€260–320", href: "#contact", media: frames("Linha", "aviator", "steel", "slate") },
      { slug: "mare", name: "Maré", material: "bio-acetate", price: "€170–210", href: "#contact", media: frames("Maré", "cateye", "olive", "mist") },
      { slug: "ribeira", name: "Ribeira", material: "acetate", price: "€180–230", href: "#contact", media: frames("Ribeira", "panto", "honey", "blush") },
      { slug: "atlas", name: "Atlas", material: "steel", price: "€150–190", href: "#contact", media: frames("Atlas", "square", "black", "paper") },
      { slug: "nevoa", name: "Névoa", material: "acetate", price: "€200–250", href: "#contact", media: frames("Névoa", "round", "crystal", "slate") },
      { slug: "douro", name: "Douro", material: "horn", price: "€420–560", href: "#contact", media: frames("Douro", "panto", "tortoise", "mist") },
      { slug: "sal", name: "Sal", material: "acetate", price: "€160–200", href: "#contact", media: frames("Sal", "cateye", "rose", "sand") },
      { slug: "foz", name: "Foz", material: "titanium", price: "€280–340", href: "#contact", media: frames("Foz", "round", "gold", "sage") },
      { slug: "granito", name: "Granito", material: "acetate", price: "€190–230", href: "#contact", media: frames("Granito", "square", "olive", "blush") },
      { slug: "ponte", name: "Ponte", material: "steel", price: "€140–180", href: "#contact", media: frames("Ponte", "aviator", "gold", "mist") },
      { slug: "luz", name: "Luz", material: "bio-acetate", price: "€170–220", href: "#contact", media: frames("Luz", "panto", "crystal", "sand") },
    ] as Collection[],
  },

  manifesto: {
    label: "How we work",
    /** Two short phrases repeated across the screen; typed in, then folded away */
    phrases: ["LOOK CLOSER", "SEE CLEARLY"],
    /** Read by screen readers instead of the repeated rows */
    summary: "Look closer, see clearly: we take the time an eye exam needs.",
  },

  contact: {
    label: "Visit",
    lines: ["Book an eye exam", "this week,", "in Porto"],
    address: ["Rua de Cedofeita 412", "4050-174 Porto"],
    phone: "+351 220 000 412",
    email: "hello@vidakai-optics.example",
    hours: [
      { days: "Mon–Fri", time: "09:30–19:00" },
      { days: "Sat", time: "10:00–14:00" },
    ],
    social: [
      { label: "Instagram", href: "https://instagram.com/" },
      { label: "Google Maps", href: "https://maps.google.com/" },
    ] as Link[],
    legal: [
      { label: "Privacy", href: "#contact" },
      { label: "Complaints book", href: "#contact" },
    ] as Link[],
    /** Accessible name of the animated eyes */
    eyesLabel: "Two eyes drawn with brackets, glancing around and blinking",
  },
};

export type Site = typeof site;
