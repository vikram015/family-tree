/**
 * Looks for the A4 biodata sheet (the PDF / WhatsApp image). Every template is
 * built from the same BiodataView; only the styling in BiodataPaper changes.
 * To add one, add an entry here: no other file needs to know about it.
 */
export type HeadingStyle = "bar" | "underline" | "pill" | "plain";
export type BorderStyle = "double" | "single" | "none";

export type PaperTemplate = {
  id: string;
  name: string;
  accent: string;
  /** Text colour for headings sitting on the accent (bar / pill). */
  onAccent: string;
  ink: string;
  labelInk: string;
  paperBg: string;
  heading: HeadingStyle;
  border: BorderStyle;
  fontFamily: string;
  /** Mark above the title; empty for none. */
  ornament: string;
  /** Show the photo in a rounded frame instead of a rectangle. */
  roundPhoto: boolean;
};

const SANS = '"Noto Sans", "Noto Sans Devanagari", Roboto, sans-serif';
const SERIF = '"Noto Serif", "Noto Serif Devanagari", Georgia, serif';

export const PAPER_TEMPLATES: PaperTemplate[] = [
  {
    id: "classic",
    name: "Classic",
    accent: "#7c2d12",
    onAccent: "#fff",
    ink: "#1c1917",
    labelInk: "#57534e",
    paperBg: "#fff",
    heading: "bar",
    border: "double",
    fontFamily: SANS,
    ornament: "ॐ",
    roundPhoto: false,
  },
  {
    id: "royal",
    name: "Royal",
    accent: "#1e3a5f",
    onAccent: "#f6e7b4",
    ink: "#111827",
    labelInk: "#4b5563",
    paperBg: "#fffdf6",
    heading: "underline",
    border: "double",
    fontFamily: SERIF,
    ornament: "❖",
    roundPhoto: false,
  },
  {
    id: "garden",
    name: "Garden",
    accent: "#047857",
    onAccent: "#fff",
    ink: "#14231c",
    labelInk: "#4b6358",
    paperBg: "#f3faf6",
    heading: "pill",
    border: "single",
    fontFamily: SANS,
    ornament: "✿",
    roundPhoto: true,
  },
  {
    id: "minimal",
    name: "Minimal",
    accent: "#334155",
    onAccent: "#fff",
    ink: "#0f172a",
    labelInk: "#64748b",
    paperBg: "#fff",
    heading: "plain",
    border: "none",
    fontFamily: SANS,
    ornament: "",
    roundPhoto: false,
  },
];

export const DEFAULT_TEMPLATE_ID = "classic";
/** Not a sheet: the phone card. Chosen by default; the PDF then uses the default sheet. */
export const CARD_TEMPLATE_ID = "card";

export const templateById = (id: string): PaperTemplate =>
  PAPER_TEMPLATES.find((t) => t.id === id) ?? PAPER_TEMPLATES[0];
