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
  /** "Read more" link in the open panel */
  href?: string;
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

/** Frame size as printed inside the temple: lens width, bridge, temple length (mm), plus lens height and weight */
export type FrameSize = { lens: number; bridge: number; temple: number; height: number; weight: number };

export type Frame = {
  slug: string;
  name: string;
  maker: string;
  material: string;
  /** Price of the frame alone, shown on the wall and the page */
  price: string;
  shape: FrameShape;
  /** First finish is the default; each one is a swatch on the frame's page */
  finishes: FrameFinish[];
  backdrop: Backdrop;
  size: FrameSize;
  fit: "narrow" | "medium" | "wide";
  intro: string;
  story: string[];
  /** Other frames shown at the bottom of the page */
  related: string[];
  /** Set by frame(): the page URL and the picture on the wall */
  href: string;
  media: Media;
  /** Real photos per finish, if you have them: { tortoise: { type: "image", … } } */
  photos?: Partial<Record<FrameFinish, Media>>;
};

/** Exams are done in store by optometrists; surgeries with partner surgeons */
export type Care = {
  slug: string;
  kind: "exam" | "surgery";
  name: string;
  intro: string;
  /** Who does it, how long it takes, what it costs, how long recovery takes */
  meta: { label: string; value: string }[];
  /** Hero symbols for this page (same tokens as site.hero.symbols) */
  symbols: SymbolFrame[];
  steps: { title: string; time: string; text: string }[];
  goodFor: string[];
  notFor: string[];
  aftercare: string[];
  faq: { q: string; a: string }[];
  related: string[];
};

/** A frame entry: fills in its page URL and its picture on the wall (first finish, or a real photo) */
function frame(f: Omit<Frame, "href" | "media">): Frame {
  return { ...f, href: `/frames/${f.slug}`, media: f.photos?.[f.finishes[0]] ?? frameScene(f, f.finishes[0]) };
}

/** The drawn picture of a frame in one finish */
export function frameScene(f: Pick<Frame, "name" | "shape" | "backdrop">, finish: FrameFinish, backdrop: Backdrop = f.backdrop, zoom = 1): Media {
  return { type: "scene", kind: "frames", shape: f.shape, finish, backdrop, zoom, alt: `${f.name} frames in ${finish}, ${f.shape} shape` };
}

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
    book: { label: "Book an exam", href: "/#contact" },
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
        href: "/care/eye-exam",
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
        href: "/frames/aster",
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
        href: "/care/laser-vision-correction",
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
    cta: "See this frame",
    items: [
      frame({ slug: "aster", name: "Aster", maker: "Oficina Lume", material: "acetate", price: "€210", shape: "round", finishes: ["tortoise", "black", "honey"], backdrop: "sand", size: { lens: 47, bridge: 22, temple: 145, height: 42, weight: 22 }, fit: "medium", intro: "A full round in thick Italian acetate, polished by hand for three days.", story: ["Aster is the shape most people try first and keep: a true circle, softened where it meets the brow.", "The bridge sits a little high, so it works on low nose bridges without pads."], related: ["nevoa", "foz", "douro"] }),
      frame({ slug: "linha", name: "Linha", maker: "Atelier Fio", material: "titanium", price: "€290", shape: "aviator", finishes: ["steel", "gold"], backdrop: "slate", size: { lens: 54, bridge: 16, temple: 140, height: 46, weight: 14 }, fit: "wide", intro: "A double-bridge aviator in beta titanium, light enough to forget.", story: ["Linha bends a little and springs back, so it survives being sat on.", "Adjustable nose pads make it easy to fit strong prescriptions close to the eye."], related: ["ponte", "foz", "atlas"] }),
      frame({ slug: "mare", name: "Maré", maker: "Costa Norte", material: "bio-acetate", price: "€190", shape: "cateye", finishes: ["olive", "black", "rose"], backdrop: "mist", size: { lens: 52, bridge: 18, temple: 145, height: 40, weight: 21 }, fit: "medium", intro: "A soft cat-eye in plant-based acetate, lifted at the outer corner.", story: ["The upswept corner follows the brow, so the frame lifts the face without looking theatrical.", "Bio-acetate is made from cotton and wood fibre and needs no petroleum plasticiser."], related: ["sal", "ribeira", "luz"] }),
      frame({ slug: "ribeira", name: "Ribeira", maker: "Oficina Lume", material: "acetate", price: "€205", shape: "panto", finishes: ["honey", "tortoise", "crystal"], backdrop: "blush", size: { lens: 49, bridge: 21, temple: 145, height: 43, weight: 23 }, fit: "medium", intro: "A panto with a flat brow line: round below, straight above.", story: ["Ribeira's flat top keeps varifocal reading zones large, because the lens stays deep at the bottom.", "Seven-barrel hinges, riveted by hand."], related: ["aster", "douro", "granito"] }),
      frame({ slug: "atlas", name: "Atlas", maker: "Ferro & Filho", material: "stainless steel", price: "€170", shape: "square", finishes: ["black", "steel"], backdrop: "paper", size: { lens: 52, bridge: 19, temple: 145, height: 41, weight: 19 }, fit: "wide", intro: "A rounded square with a strong brow, for wider faces.", story: ["Atlas is cut from 1 mm sheet steel and finished in a matte coat that does not show fingerprints.", "Wide enough for faces that find most frames tight at the temples."], related: ["granito", "linha", "ponte"] }),
      frame({ slug: "nevoa", name: "Névoa", maker: "Costa Norte", material: "acetate", price: "€225", shape: "round", finishes: ["crystal", "tortoise", "olive"], backdrop: "slate", size: { lens: 45, bridge: 23, temple: 140, height: 41, weight: 20 }, fit: "narrow", intro: "A small round in clear acetate that almost disappears on the face.", story: ["Névoa suits narrow faces and children's adult-sized first frames.", "Clear acetate shows the steel core wire running along each arm."], related: ["aster", "luz", "foz"] }),
      frame({ slug: "douro", name: "Douro", maker: "Casa Corno", material: "buffalo horn", price: "€490", shape: "panto", finishes: ["tortoise", "black"], backdrop: "mist", size: { lens: 50, bridge: 22, temple: 145, height: 44, weight: 18 }, fit: "medium", intro: "Cut from a single piece of buffalo horn; no two are marked the same.", story: ["Horn warms to skin temperature, never causes allergies and gets a deeper shine with every year of wear.", "Each frame takes around eight hours to cut, shape and polish."], related: ["ribeira", "aster", "granito"] }),
      frame({ slug: "sal", name: "Sal", maker: "Costa Norte", material: "acetate", price: "€180", shape: "cateye", finishes: ["rose", "crystal", "black"], backdrop: "sand", size: { lens: 50, bridge: 17, temple: 140, height: 39, weight: 20 }, fit: "narrow", intro: "A small cat-eye in milky rose, for narrow faces.", story: ["Sal keeps the cat-eye lift but in a smaller size, so it does not overwhelm a narrow face.", "Comes with a matching sun clip."], related: ["mare", "luz", "nevoa"] }),
      frame({ slug: "foz", name: "Foz", maker: "Atelier Fio", material: "titanium", price: "€310", shape: "round", finishes: ["gold", "steel"], backdrop: "sage", size: { lens: 48, bridge: 21, temple: 145, height: 44, weight: 11 }, fit: "medium", intro: "A thin titanium round at 11 grams, the lightest frame on the wall.", story: ["Foz has no screws at the hinge: each arm hooks in and is held by its own spring.", "Good for strong prescriptions, because the thin rim hides less of the lens edge."], related: ["linha", "aster", "nevoa"] }),
      frame({ slug: "granito", name: "Granito", maker: "Ferro & Filho", material: "acetate", price: "€200", shape: "square", finishes: ["olive", "black", "tortoise"], backdrop: "blush", size: { lens: 51, bridge: 20, temple: 145, height: 42, weight: 26 }, fit: "wide", intro: "A thick square with a keyhole bridge, heavy on purpose.", story: ["Granito is 6 mm thick at the front, so it frames the eyes strongly even with thin lenses.", "The keyhole bridge spreads its weight over the sides of the nose."], related: ["atlas", "ribeira", "douro"] }),
      frame({ slug: "ponte", name: "Ponte", maker: "Ferro & Filho", material: "stainless steel", price: "€160", shape: "aviator", finishes: ["gold", "steel"], backdrop: "mist", size: { lens: 55, bridge: 17, temple: 145, height: 47, weight: 17 }, fit: "wide", intro: "A classic double-bridge aviator in steel, the most affordable frame on the wall.", story: ["Ponte takes sun lenses as well as prescription ones.", "Spare nose pads are included."], related: ["linha", "atlas", "foz"] }),
      frame({ slug: "luz", name: "Luz", maker: "Oficina Lume", material: "bio-acetate", price: "€195", shape: "panto", finishes: ["crystal", "honey", "rose"], backdrop: "sand", size: { lens: 48, bridge: 20, temple: 140, height: 41, weight: 19 }, fit: "narrow", intro: "A small panto in clear bio-acetate, made for everyday.", story: ["Luz has a slightly lower bridge for narrow noses.", "The most popular first frame for people new to glasses."], related: ["nevoa", "sal", "ribeira"] }),
    ] as Frame[],
  },

  /** Frame page labels and the lens options listed on every frame page */
  framePage: {
    finish: "Finish",
    book: { label: "Book a fitting", href: "/#contact" },
    sizeTitle: "Size",
    sizeNote: "Printed inside the left arm as lens width, bridge and arm length in millimetres.",
    fit: { narrow: "Narrow fit", medium: "Medium fit", wide: "Wide fit" },
    lensesTitle: "Lenses for this frame",
    lenses: [
      { name: "Single vision", text: "One prescription across the whole lens.", price: "from €90" },
      { name: "Varifocal", text: "Distance at the top, reading at the bottom, no line between.", price: "from €260" },
      { name: "Office", text: "Screen and desk distance, wider than a varifocal's middle.", price: "from €190" },
      { name: "Thin 1.67 / 1.74", text: "For strong prescriptions, up to 40% thinner.", price: "+ €80 / + €140" },
    ],
    galleryTitle: "Closer",
    relatedTitle: "Also on the wall",
    loupeHint: "Move over the picture to look closer",
  },

  care: {
    label: "Exams and surgery",
    title: "Exams in store, surgery with our partner surgeons",
    cta: "Read more",
    book: { label: "Book an appointment", href: "/#contact" },
    labels: { steps: "What happens", goodFor: "Good for", notFor: "Not for", aftercare: "After", faq: "Questions", related: "Other care" },
    disclaimer: "General information only. Whether a treatment suits you is decided at a consultation.",
    items: [
      {
        slug: "eye-exam",
        kind: "exam",
        name: "Eye exam",
        intro: "Forty-five minutes with an optometrist: how sharply you see, how your eyes work together and how healthy they are.",
        meta: [
          { label: "With", value: "Optometrist" },
          { label: "Length", value: "45 min" },
          { label: "Price", value: "€55" },
          { label: "Recovery", value: "None" },
        ],
        symbols: [["E>", "E^", "E<"], ["C>", "Cv", "C<"], ["H", "O", "V"]],
        steps: [
          { title: "History", time: "5 min", text: "Your eyes, your health, your work and screens, and what you want to see better." },
          { title: "Pre-tests", time: "10 min", text: "Eye pressure, a map of your visual field and a photo of the back of each eye." },
          { title: "Refraction", time: "15 min", text: "Lenses swapped in front of each eye until letters are as sharp as they can be." },
          { title: "Eye health", time: "10 min", text: "The front and back of each eye under a slit lamp microscope." },
          { title: "Results", time: "5 min", text: "Your prescription on paper and what changed since last time, in plain words." },
        ],
        goodFor: ["Anyone over 16 every two years", "Every year over 60, or with diabetes", "Headaches or tired eyes at screens"],
        notFor: ["Sudden loss of vision or a painful red eye: go to an emergency department"],
        aftercare: ["You can drive straight after; we do not dilate pupils unless needed", "Your prescription is valid for two years"],
        faq: [
          { q: "Do I need to bring anything?", a: "Your current glasses or contact lenses, and a list of any medicines you take." },
          { q: "Can I use the prescription elsewhere?", a: "Yes. It is yours, and we print it whether or not you buy glasses here." },
        ],
        related: ["childrens-exam", "contact-lens-fitting", "dry-eye-clinic"],
      },
      {
        slug: "childrens-exam",
        kind: "exam",
        name: "Children's eye exam",
        intro: "A slower exam for ages 4 to 15, with pictures instead of letters for younger children.",
        meta: [
          { label: "With", value: "Optometrist" },
          { label: "Length", value: "40 min" },
          { label: "Price", value: "€40" },
          { label: "Recovery", value: "None" },
        ],
        symbols: [["C<", "C>"], ["E^", "Ev"], ["O", "K"]],
        steps: [
          { title: "Settle in", time: "5 min", text: "A parent stays in the room the whole time." },
          { title: "Vision", time: "15 min", text: "Picture or letter charts, depth and colour tests." },
          { title: "Focusing", time: "10 min", text: "How well the eyes focus and team up, the cause of most reading trouble." },
          { title: "Results", time: "10 min", text: "Explained to the parent and, simply, to the child." },
        ],
        goodFor: ["Before starting school", "Trouble reading the board or losing place in a book", "Squinting, rubbing eyes or headaches"],
        notFor: ["Children under 4: we refer to a paediatric ophthalmologist"],
        aftercare: ["A recheck after six months if glasses are prescribed"],
        faq: [{ q: "Will my child need eye drops?", a: "Sometimes, to relax focusing for an accurate result. We will ask you first." }],
        related: ["eye-exam", "contact-lens-fitting", "dry-eye-clinic"],
      },
      {
        slug: "contact-lens-fitting",
        kind: "exam",
        name: "Contact lens fitting",
        intro: "We measure the front of your eye, choose a lens, and teach you to put it in and take it out.",
        meta: [
          { label: "With", value: "Optometrist" },
          { label: "Length", value: "60 min + check" },
          { label: "Price", value: "€60" },
          { label: "Recovery", value: "None" },
        ],
        symbols: [["O", "O"], ["C^", "Cv"], ["O", "+", "O"]],
        steps: [
          { title: "Measure", time: "15 min", text: "A map of the curve of each cornea." },
          { title: "Trial", time: "20 min", text: "Trial lenses settle for a while, then we check fit and vision." },
          { title: "Lesson", time: "25 min", text: "Putting lenses in, taking them out and keeping them clean, until you can do it alone." },
          { title: "Check", time: "after 2 weeks", text: "A short follow-up once you have worn them for a while." },
        ],
        goodFor: ["Sport", "Strong prescriptions that feel distorted in glasses", "Occasional wear alongside glasses"],
        notFor: ["Active eye infections", "Very dry eyes, until treated"],
        aftercare: ["Never sleep or swim in daily lenses", "A yearly lens check"],
        faq: [{ q: "Is it uncomfortable?", a: "Most people feel the lens for the first minute and then forget it." }],
        related: ["eye-exam", "dry-eye-clinic", "laser-vision-correction"],
      },
      {
        slug: "dry-eye-clinic",
        kind: "exam",
        name: "Dry eye clinic",
        intro: "For eyes that burn, water or tire by the end of the day: we find the cause and plan treatment.",
        meta: [
          { label: "With", value: "Optometrist" },
          { label: "Length", value: "45 min" },
          { label: "Price", value: "€65" },
          { label: "Recovery", value: "None" },
        ],
        symbols: [["O", "-", "O"], ["Cv", "C^"], ["+", "+"]],
        steps: [
          { title: "Questionnaire", time: "5 min", text: "How often and when your eyes feel dry." },
          { title: "Tear film", time: "15 min", text: "How fast your tears break up, and how much of them there is." },
          { title: "Eyelids", time: "15 min", text: "The oil glands along the lid edge, photographed." },
          { title: "Plan", time: "10 min", text: "Drops, warm compresses or in-store treatment, with a review after six weeks." },
        ],
        goodFor: ["Long screen days", "Contact lens wearers", "Eyes that sting in air conditioning"],
        notFor: ["Sudden pain or loss of vision: see a doctor urgently"],
        aftercare: ["Review after six weeks"],
        faq: [{ q: "Will drops fix it?", a: "Often they help, but treating the eyelid glands usually matters more." }],
        related: ["eye-exam", "contact-lens-fitting", "laser-vision-correction"],
      },
      {
        slug: "laser-vision-correction",
        kind: "surgery",
        name: "Laser vision correction",
        intro: "A consultation here, then surgery with our partner ophthalmologists to reshape the cornea and reduce or remove the need for glasses.",
        meta: [
          { label: "With", value: "Partner ophthalmologist" },
          { label: "Surgery", value: "About 15 min for both eyes" },
          { label: "Consultation", value: "€90, deducted if you go ahead" },
          { label: "Recovery", value: "Most people work after 2–3 days" },
        ],
        symbols: [["O", "+", "O"], ["E>", "E<"], ["C>", "C<"]],
        steps: [
          { title: "Consultation", time: "90 min, here", text: "Full eye exam, corneal thickness and shape, and an honest view on whether surgery suits you." },
          { title: "Surgeon review", time: "30 min", text: "The surgeon checks your results and explains which laser method fits your eyes." },
          { title: "Surgery day", time: "about 2 hours on site", text: "Numbing drops, about 15 minutes in the laser room, then rest. Someone drives you home." },
          { title: "Next day", time: "15 min, here", text: "We check healing and vision." },
          { title: "Follow-up", time: "1 week, 1 month, 3 months", text: "Checks until your vision is stable." },
        ],
        goodFor: ["Adults over 21 with a stable prescription for a year", "Short sight, long sight and astigmatism within the treatable range"],
        notFor: ["Thin or irregular corneas", "Pregnancy or breastfeeding", "Some eye diseases, decided at the consultation"],
        aftercare: ["Protective shields at night for a week", "No swimming or eye make-up for two weeks", "Drops for about a month"],
        faq: [
          { q: "Does it hurt?", a: "Numbing drops mean most people feel pressure rather than pain; eyes are often gritty for a day." },
          { q: "Will I never need glasses again?", a: "Many people do not for distance, but reading glasses usually return in your mid-40s, as for everyone." },
        ],
        related: ["eye-exam", "cataract-surgery", "contact-lens-fitting"],
      },
      {
        slug: "cataract-surgery",
        kind: "surgery",
        name: "Cataract surgery",
        intro: "When a clouded natural lens is replaced with a clear artificial one. We find it, refer you, and look after you before and after.",
        meta: [
          { label: "With", value: "Partner ophthalmologist" },
          { label: "Surgery", value: "About 20 min per eye" },
          { label: "Referral", value: "Included in the eye exam" },
          { label: "Recovery", value: "Most daily tasks within a few days" },
        ],
        symbols: [["O", "O"], ["C^", "C^"], ["E>", "+"]],
        steps: [
          { title: "Diagnosis", time: "in your eye exam", text: "We see the cataract with the slit lamp and measure how much it affects your vision." },
          { title: "Referral", time: "within 2 weeks", text: "To a partner surgeon, with your measurements sent ahead." },
          { title: "Surgery", time: "half a day", text: "Usually one eye at a time, under local anaesthetic, as a day case." },
          { title: "New glasses", time: "after 4–6 weeks", text: "Once the eye has settled, a new exam and, if needed, new lenses." },
        ],
        goodFor: ["Cloudy, dim or glary vision that makes daily tasks harder", "Trouble with headlights at night"],
        notFor: ["Early cataracts that do not yet affect daily life: these are watched, not operated"],
        aftercare: ["Drops for about four weeks", "No heavy lifting for a week", "Wear the shield at night"],
        faq: [{ q: "Am I awake?", a: "Yes, with numbing drops and often a mild sedative. You see light, not the instruments." }],
        related: ["eye-exam", "laser-vision-correction", "dry-eye-clinic"],
      },
    ] as Care[],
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

export const findFrame = (slug: string) => site.frames.items.find((f) => f.slug === slug);
export const findCare = (slug: string) => site.care.items.find((c) => c.slug === slug);
