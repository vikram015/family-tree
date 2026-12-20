import { BiodataData } from "../../services/apiService";
import {
  Lang,
  ageFrom,
  choiceLabel,
  formatDate,
  isFemale,
  isMale,
  label,
  personName,
  pick,
  siblingTag,
} from "./biodataI18n";

/**
 * What the user types in. Everything is optional: where a field is empty the
 * biodata uses what the family tree knows (and, for names, its Hindi form).
 * Kept only in this browser; see BiodataPage.
 */
export type Extras = {
  /** A photo chosen for this biodata only, as a data URL. Empty = use the profile photo. */
  photo: string;
  /** The uncropped original behind `photo`, kept so it can be re-adjusted. */
  photoSource: string;
  /** Leave the photo off the biodata altogether. */
  noPhoto: boolean;
  /** Show the "Kinvia verified lineage" badge. */
  showSeal: boolean;
  /** Date of birth as yyyy-mm-dd, only if corrected here. Empty = use the tree's. */
  dob: string;
  birthTime: string;
  birthPlace: string;
  height: string;
  complexion: string;
  maritalStatus: string;
  diet: string;
  religion: string;
  caste: string;
  gotra: string;
  gotraMother: string;
  gotraDadi: string;
  gotraNani: string;
  rashi: string;
  manglik: string;
  education: string;
  occupation: string;
  income: string;
  aboutMe: string;
  expectations: string;
  contactName: string;
  contactPhone: string;
  contactAddress: string;
};

export const EMPTY_EXTRAS: Extras = {
  photo: "",
  photoSource: "",
  noPhoto: false,
  showSeal: true,
  dob: "",
  birthTime: "",
  birthPlace: "",
  height: "",
  complexion: "",
  maritalStatus: "",
  diet: "",
  religion: "",
  caste: "",
  gotra: "",
  gotraMother: "",
  gotraDadi: "",
  gotraNani: "",
  rashi: "",
  manglik: "",
  education: "",
  occupation: "",
  income: "",
  aboutMe: "",
  expectations: "",
  contactName: "",
  contactPhone: "",
  contactAddress: "",
};

export type Row = [label: string, value: string];
export type Section = { id: string; title: string; rows: Row[] };

export type BiodataView = {
  name: string;
  /** "27 yrs • 5 ft 5 in" */
  subtitle: string;
  place: string;
  chips: { text: string; tone: "blue" | "green" }[];
  sealText: string;
  sections: Section[];
  contact: { name: string; phone: string; address: string } | null;
  shareText: string;
};

/** The server's value in the chosen language, unless the user typed their own. */
const typedOr = (typed: string, serverEn?: string | null, serverHi?: string | null, lang: Lang = "en") =>
  typed.trim() || pick(lang, serverEn, serverHi);

export function buildBiodata(data: BiodataData, extras: Extras, lang: Lang): BiodataView {
  const L = (k: Parameters<typeof label>[1]) => label(lang, k);
  const { person, parents, siblings, career, matriarchs: m } = data;
  const father = parents.find((p) => isMale(p.gender));
  const mother = parents.find((p) => isFemale(p.gender));
  const dob = extras.dob || person.dob;
  const age = ageFrom(dob);

  const name = personName(lang, person);
  const education =
    extras.education.trim() ||
    (career ? [career.highestDegree, career.university].filter(Boolean).join(", ") : "");
  const jobTitle = career?.title || "";
  const occupation =
    extras.occupation.trim() ||
    (career ? [career.title, career.organization].filter(Boolean).join(", ") : "");

  const marital =
    extras.maritalStatus || (person.isMarried ? "Married" : "Never Married");
  const maritalText = choiceLabel(lang, "maritalStatus", marital);

  const gotra = typedOr(extras.gotra, person.gotra, person.gotraHindi, lang);
  const caste = typedOr(extras.caste, person.casteName, person.casteNameHindi, lang);
  const gotraM = typedOr(extras.gotraMother, m?.mother?.gotra, m?.mother?.gotraHindi, lang);
  const gotraD = typedOr(extras.gotraDadi, m?.paternalGrandmother?.gotra, m?.paternalGrandmother?.gotraHindi, lang);
  const gotraN = typedOr(extras.gotraNani, m?.maternalGrandmother?.gotra, m?.maternalGrandmother?.gotraHindi, lang);
  const withWho = (g: string, who?: { name: string; nameHindi?: string | null } | null) =>
    g && who ? `${g} (${personName(lang, who)})` : g;

  const siblingRows = siblings
    .filter((s) => s.isAlive !== false)
    .map((s) => {
      const tag = siblingTag(lang, s, dob);
      return tag ? `${personName(lang, s)} (${tag})` : personName(lang, s);
    })
    .join("\n");

  // "Gangwa, Hisar, Haryana": each part falls back to English on its own.
  const seat = person.ancestralSeat;
  const ancestralSeat = seat
    ? [
        pick(lang, seat.village, seat.villageHindi),
        pick(lang, seat.district, seat.districtHindi),
        pick(lang, seat.state, seat.stateHindi),
      ]
        .filter(Boolean)
        .join(", ")
    : "";

  const place = extras.birthPlace.trim() || person.birthPlaceName || "";
  const ageText = age !== null ? `${age} ${L("years")}` : "";

  const sections: Section[] = [
    {
      id: "personal",
      title: L("personalHoroscope"),
      rows: [
        [L("dob"), formatDate(lang, dob) + (age !== null ? ` (${age} ${L("yearsLong")})` : "")],
        [L("birthTime"), extras.birthTime],
        [L("birthPlace"), place],
        [L("height"), extras.height],
        [L("maritalStatus"), maritalText],
        [L("manglik"), extras.manglik ? choiceLabel(lang, "manglik", extras.manglik) : ""],
        [L("rashi"), extras.rashi],
        [L("complexion"), extras.complexion ? choiceLabel(lang, "complexion", extras.complexion) : ""],
        [L("diet"), extras.diet ? choiceLabel(lang, "diet", extras.diet) : ""],
        [L("bloodGroup"), person.bloodGroup || ""],
      ],
    },
    {
      id: "career",
      title: L("educationProfession"),
      rows: [
        [L("education"), education],
        [L("occupation"), occupation],
        [L("income"), extras.income],
      ],
    },
    {
      id: "family",
      title: L("familyDetails"),
      rows: [
        [L("father"), father ? personName(lang, father) : ""],
        [L("mother"), mother ? personName(lang, mother) : ""],
        [L("siblings"), siblingRows],
        [L("ancestralSeat"), ancestralSeat],
        [L("religion"), extras.religion],
        [L("caste"), caste],
        [`${L("gotraHeading")} — ${L("gotraSelf")}`, gotra],
        [`${L("gotraHeading")} — ${L("gotraMother")}`, withWho(gotraM, m?.mother)],
        [`${L("gotraHeading")} — ${L("gotraDadi")}`, withWho(gotraD, m?.paternalGrandmother)],
        [`${L("gotraHeading")} — ${L("gotraNani")}`, withWho(gotraN, m?.maternalGrandmother)],
      ],
    },
    {
      id: "about",
      title: L("aboutExpectations"),
      rows: [
        [L("aboutMe"), extras.aboutMe],
        [L("expectations"), extras.expectations],
      ],
    },
  ];

  const oldest = data.lineage[0];
  const sealText = oldest
    ? `${L("verifiedLineage")} • ${personName(lang, oldest).toUpperCase()} ${L("lineageSuffix")}`
    : L("verifiedLineage");

  const chips: BiodataView["chips"] = [];
  if (education) chips.push({ text: education.split(",")[0].trim(), tone: "blue" });
  if (jobTitle) chips.push({ text: jobTitle, tone: "blue" });
  if (gotra) chips.push({ text: `${gotra} ${L("gotraWord")}`, tone: "green" });

  const contactName = extras.contactName.trim();
  const contactPhone = extras.contactPhone.trim();
  const contactAddress = extras.contactAddress.trim();
  const contact =
    contactPhone || contactAddress
      ? { name: contactName, phone: contactPhone, address: contactAddress }
      : null;

  // A short text for chat apps. No phone number or address: those travel in the
  // PDF, which the person chooses to attach.
  const shareLines = [
    `*${L("shareIntro")}*`,
    name,
    [ageText, extras.height].filter(Boolean).join(" • "),
    education && `${L("education")}: ${education}`,
    occupation && `${L("occupation")}: ${occupation}`,
    gotra && `${L("gotraHeading")}: ${gotra}`,
    father && `${L("father")}: ${personName(lang, father)}`,
    place && `${L("birthPlace")}: ${place}`,
  ].filter(Boolean) as string[];

  return {
    name,
    subtitle: [ageText, extras.height].filter(Boolean).join(" • "),
    place,
    chips,
    sealText,
    sections,
    contact,
    shareText: shareLines.join("\n"),
  };
}
