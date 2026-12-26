/**
 * English / Hindi for the marriage biodata.
 *
 * Two kinds of text are translated here:
 *  - fixed labels and the fixed choices (complexion, diet, ...): a dictionary;
 *  - names that come from the tree (person, relatives, caste, gotra): the
 *    Hindi value when the data has one, otherwise the English value. The
 *    fallback is per value, so one missing Hindi name never blanks the page.
 * Free text the user types (about me, expectations, address, ...) is shown as
 * typed in either language.
 */

export type Lang = "en" | "hi";

const EN = {
  title: "Marriage Biodata",
  verifiedLineage: "KINVIA VERIFIED LINEAGE",
  lineageSuffix: "LINEAGE",
  personalDetails: "Personal Details",
  personalHoroscope: "Personal & Horoscope",
  familyDetails: "Family & Lineage",
  educationProfession: "Education & Profession",
  aboutExpectations: "About & Expectations",
  religionCaste: "Religion & Community",
  gotraHeading: "Gotra",
  contactHeading: "Contact",
  inquiries: "For Matrimonial Inquiries",
  name: "Name",
  dob: "Date of Birth",
  birthTime: "Time of Birth",
  birthPlace: "Birth Place",
  height: "Height",
  complexion: "Complexion",
  maritalStatus: "Marital Status",
  manglik: "Manglik",
  rashi: "Rashi",
  diet: "Diet",
  bloodGroup: "Blood Group",
  education: "Education",
  occupation: "Occupation",
  income: "Annual Income",
  ancestralSeat: "Ancestral Seat",
  father: "Father",
  mother: "Mother",
  siblings: "Siblings",
  religion: "Religion",
  caste: "Caste / Community",
  gotraSelf: "Self",
  gotraMother: "Mother's",
  gotraDadi: "Dadi's",
  gotraNani: "Nani's",
  aboutMe: "About Me",
  expectations: "Partner Preferences",
  contactPerson: "Contact Person",
  phone: "Phone",
  address: "Address",
  years: "yrs",
  yearsLong: "years",
  brother: "brother",
  sister: "sister",
  elder: "elder",
  younger: "younger",
  married: "married",
  unmarried: "unmarried",
  gotraWord: "Gotra",
  footer: "Biodata generated with",
  footerTail: "— build and share your family tree at",
  download: "Download PDF",
  shareWhatsApp: "Share on WhatsApp",
  shareIntro: "Marriage Biodata",
};

const HI: typeof EN = {
  title: "विवाह बायोडाटा",
  verifiedLineage: "किन्विया सत्यापित वंश",
  lineageSuffix: "वंश",
  personalDetails: "व्यक्तिगत विवरण",
  personalHoroscope: "व्यक्तिगत एवं कुंडली",
  familyDetails: "परिवार एवं वंश",
  educationProfession: "शिक्षा एवं व्यवसाय",
  aboutExpectations: "परिचय एवं अपेक्षाएँ",
  religionCaste: "धर्म एवं समाज",
  gotraHeading: "गोत्र",
  contactHeading: "संपर्क",
  inquiries: "विवाह संबंधी पूछताछ के लिए",
  name: "नाम",
  dob: "जन्म तिथि",
  birthTime: "जन्म समय",
  birthPlace: "जन्म स्थान",
  height: "ऊँचाई",
  complexion: "रंग",
  maritalStatus: "वैवाहिक स्थिति",
  manglik: "मांगलिक",
  rashi: "राशि",
  diet: "आहार",
  bloodGroup: "रक्त समूह",
  education: "शिक्षा",
  occupation: "व्यवसाय",
  income: "वार्षिक आय",
  ancestralSeat: "पैतृक स्थान",
  father: "पिता",
  mother: "माता",
  siblings: "भाई-बहन",
  religion: "धर्म",
  caste: "जाति / समाज",
  gotraSelf: "स्वयं का",
  gotraMother: "माता का",
  gotraDadi: "दादी का",
  gotraNani: "नानी का",
  aboutMe: "मेरे बारे में",
  expectations: "जीवनसाथी से अपेक्षाएँ",
  contactPerson: "संपर्क व्यक्ति",
  phone: "फ़ोन",
  address: "पता",
  years: "वर्ष",
  yearsLong: "वर्ष",
  brother: "भाई",
  sister: "बहन",
  elder: "बड़ा",
  younger: "छोटा",
  married: "विवाहित",
  unmarried: "अविवाहित",
  gotraWord: "गोत्र",
  footer: "यह बायोडाटा",
  footerTail: "से बनाया गया है — अपना वंश-वृक्ष बनाएँ और साझा करें:",
  download: "PDF डाउनलोड करें",
  shareWhatsApp: "WhatsApp पर भेजें",
  shareIntro: "विवाह बायोडाटा",
};

export type LabelKey = keyof typeof EN;

export const label = (lang: Lang, key: LabelKey): string => (lang === "hi" ? HI[key] : EN[key]) || EN[key];

/** Hindi when there is one, else English. Blank strings count as missing. */
export const pick = (lang: Lang, en?: string | null, hi?: string | null): string => {
  const h = (hi || "").trim();
  const e = (en || "").trim();
  return lang === "hi" && h ? h : e;
};

export const personName = (lang: Lang, r: { name: string; nameHindi?: string | null }): string =>
  pick(lang, r.name, r.nameHindi);

/** The fixed choices. `value` is what gets stored and is always English. */
export type Choice = { value: string; en: string; hi: string };

export const CHOICES: Record<"complexion" | "diet" | "manglik" | "maritalStatus", Choice[]> = {
  complexion: [
    { value: "Fair", en: "Fair", hi: "गोरा" },
    { value: "Wheatish", en: "Wheatish", hi: "गेहुँआ" },
    { value: "Dark", en: "Dark", hi: "साँवला" },
  ],
  diet: [
    { value: "Vegetarian", en: "Vegetarian", hi: "शाकाहारी" },
    { value: "Non-vegetarian", en: "Non-vegetarian", hi: "मांसाहारी" },
    { value: "Eggetarian", en: "Eggetarian", hi: "अंडाहारी" },
    { value: "Vegan", en: "Vegan", hi: "वीगन" },
  ],
  manglik: [
    { value: "No", en: "Non-Manglik", hi: "मांगलिक नहीं" },
    { value: "Yes", en: "Manglik", hi: "मांगलिक" },
    { value: "Anshik", en: "Anshik Manglik", hi: "आंशिक मांगलिक" },
  ],
  maritalStatus: [
    { value: "Never Married", en: "Never Married", hi: "अविवाहित" },
    { value: "Divorced", en: "Divorced", hi: "तलाकशुदा" },
    { value: "Widowed", en: "Widowed", hi: "विधवा / विधुर" },
    { value: "Married", en: "Married", hi: "विवाहित" },
  ],
};

export function choiceLabel(lang: Lang, group: keyof typeof CHOICES, value: string): string {
  const c = CHOICES[group].find((x) => x.value === value);
  return c ? c[lang] : value;
}

const parseDate = (value?: string | null): Date | null => {
  if (!value) return null;
  const d = new Date(value);
  return Number.isNaN(d.getTime()) ? null : d;
};

/** A marriage biodata is not offered for anyone under 18. Unknown birth date: offered. */
export function isMinor(dob?: string | null): boolean {
  const age = ageFrom(dob);
  return age !== null && age < 18;
}

export function ageFrom(value?: string | null): number | null {
  const d = parseDate(value);
  if (!d) return null;
  const now = new Date();
  let age = now.getFullYear() - d.getFullYear();
  if (
    now.getMonth() < d.getMonth() ||
    (now.getMonth() === d.getMonth() && now.getDate() < d.getDate())
  ) {
    age -= 1;
  }
  return age >= 0 ? age : null;
}

/** "14 August 1998" / "14 अगस्त 1998". Digits stay Western in both: the rest of the app uses them. */
export function formatDate(lang: Lang, value?: string | null): string {
  const d = parseDate(value);
  if (!d) return "";
  return d.toLocaleDateString(lang === "hi" ? "hi-IN-u-nu-latn" : "en-IN", {
    day: "numeric",
    month: "long",
    year: "numeric",
  });
}

export const isMale = (g?: string | null) => (g || "").toLowerCase() === "male";
export const isFemale = (g?: string | null) => (g || "").toLowerCase() === "female";

/** "elder brother, married" / "बड़ा भाई, विवाहित" — Hindi agrees with the sibling's gender. */
export function siblingTag(
  lang: Lang,
  sib: { gender?: string | null; dob?: string | null; isMarried?: boolean },
  personDob?: string | null,
): string {
  const kind = isMale(sib.gender) ? "brother" : isFemale(sib.gender) ? "sister" : "";
  const a = parseDate(sib.dob);
  const b = parseDate(personDob);
  const order = a && b ? (a < b ? "elder" : "younger") : "";
  const marital = sib.isMarried === undefined ? "" : sib.isMarried ? "married" : "unmarried";

  if (lang === "hi") {
    const orderHi =
      order === "elder" ? (kind === "sister" ? "बड़ी" : "बड़ा") : order === "younger" ? (kind === "sister" ? "छोटी" : "छोटा") : "";
    const maritalHi = marital === "married" ? (kind === "sister" ? "विवाहित" : "विवाहित") : marital ? "अविवाहित" : "";
    return [[orderHi, kind ? HI[kind] : ""].filter(Boolean).join(" "), maritalHi].filter(Boolean).join(", ");
  }
  return [kind, order, marital].filter(Boolean).join(", ");
}
