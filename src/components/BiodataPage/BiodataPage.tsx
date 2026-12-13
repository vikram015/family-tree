import React, { useEffect, useMemo, useRef, useState } from "react";
import { Helmet } from "react-helmet-async";
import { useNavigate, useParams } from "react-router-dom";
import {
  Alert,
  Box,
  Button,
  CircularProgress,
  Container,
  MenuItem,
  Stack,
  TextField,
  Typography,
} from "@mui/material";
import DownloadOutlinedIcon from "@mui/icons-material/DownloadOutlined";
import ArrowBackIcon from "@mui/icons-material/ArrowBack";
import PhotoCameraOutlinedIcon from "@mui/icons-material/PhotoCameraOutlined";
import { ApiService, BiodataData } from "../../services/apiService";
import { brand } from "../../theme/brand";
import { PhotoCropDialog } from "./PhotoCropDialog";

/**
 * A marriage biodata, built from what the tree already knows.
 *
 * Name, birth details, career and the whole family section come from the
 * server (`/api/biodata/person/:id`). The handful of fields the app does not
 * store — height, rashi, income and so on — are typed here and kept only in
 * this browser (localStorage), never sent anywhere. The PDF is rendered
 * client-side, so nothing about the person leaves the device except the read
 * of their own data.
 */

type Extras = {
  /** A photo chosen for this biodata only, as a data URL. Empty = use the profile photo. */
  photo: string;
  /** The uncropped original behind `photo`, kept so it can be re-adjusted. */
  photoSource: string;
  birthTime: string;
  height: string;
  complexion: string;
  diet: string;
  religion: string;
  caste: string;
  gotra: string;
  gotraMother: string;
  gotraDadi: string;
  gotraNani: string;
  rashi: string;
  manglik: string;
  income: string;
  aboutMe: string;
  expectations: string;
  contactName: string;
  contactPhone: string;
  contactAddress: string;
};

const EMPTY_EXTRAS: Extras = {
  photo: "",
  photoSource: "",
  birthTime: "",
  height: "",
  complexion: "",
  diet: "",
  religion: "",
  caste: "",
  gotra: "",
  gotraMother: "",
  gotraDadi: "",
  gotraNani: "",
  rashi: "",
  manglik: "",
  income: "",
  aboutMe: "",
  expectations: "",
  contactName: "",
  contactPhone: "",
  contactAddress: "",
};

const storageKey = (personId: string) => `kinvia.biodata.extras.${personId}`;

function loadExtras(personId: string): Extras {
  try {
    const raw = localStorage.getItem(storageKey(personId));
    return raw ? { ...EMPTY_EXTRAS, ...JSON.parse(raw) } : EMPTY_EXTRAS;
  } catch {
    return EMPTY_EXTRAS;
  }
}


/**
 * Shrink a chosen photo before keeping it. A phone photo is several MB, which
 * would overflow localStorage and slow the PDF; 600px on the long side is plenty
 * for a 150x190 px slot printed on A4.
 */
function resizeImageToDataUrl(file: File, maxSide = 600): Promise<string> {
  return new Promise((resolve, reject) => {
    const url = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => {
      const scale = Math.min(1, maxSide / Math.max(img.width, img.height));
      const canvas = document.createElement("canvas");
      canvas.width = Math.round(img.width * scale);
      canvas.height = Math.round(img.height * scale);
      canvas.getContext("2d")!.drawImage(img, 0, 0, canvas.width, canvas.height);
      URL.revokeObjectURL(url);
      resolve(canvas.toDataURL("image/jpeg", 0.88));
    };
    img.onerror = () => {
      URL.revokeObjectURL(url);
      reject(new Error("That file could not be read as an image"));
    };
    img.src = url;
  });
}

function parseDate(value?: string | null): Date | null {
  if (!value) return null;
  const d = new Date(value);
  return Number.isNaN(d.getTime()) ? null : d;
}

function formatDate(value?: string | null): string {
  const d = parseDate(value);
  return d
    ? d.toLocaleDateString("en-IN", { day: "numeric", month: "long", year: "numeric" })
    : "";
}

function ageFrom(value?: string | null): number | null {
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

const isMale = (g?: string | null) => (g || "").toLowerCase() === "male";
const isFemale = (g?: string | null) => (g || "").toLowerCase() === "female";

const displayName = (r: { name: string; nameHindi?: string | null }) =>
  r.nameHindi ? `${r.name} (${r.nameHindi})` : r.name;

type Row = [label: string, value: string];

const PAPER_WIDTH = 794; // A4 at 96dpi
const APP_URL = "https://kinvia.in";
const ACCENT = "#7c2d12";

const Section: React.FC<{ title: string; rows: Row[] }> = ({ title, rows }) => {
  const visible = rows.filter(([, v]) => v && v.trim());
  if (visible.length === 0) return null;
  return (
    <Box sx={{ mb: 2.5 }}>
      <Typography
        sx={{
          fontWeight: 700,
          fontSize: 15,
          color: "#fff",
          bgcolor: ACCENT,
          px: 1.5,
          py: 0.5,
          mb: 1,
          letterSpacing: 0.5,
        }}
      >
        {title}
      </Typography>
      {visible.map(([label, value]) =>
        label ? (
          <Box key={label} sx={{ display: "flex", py: 0.4, px: 1.5, fontSize: 14 }}>
            <Box sx={{ width: 190, flexShrink: 0, color: "#57534e", fontWeight: 600 }}>
              {label}
            </Box>
            <Box sx={{ width: 16, flexShrink: 0 }}>:</Box>
            <Box sx={{ flex: 1, whiteSpace: "pre-line", color: "#1c1917" }}>{value}</Box>
          </Box>
        ) : (
          <Box
            key={title}
            sx={{ py: 0.4, px: 1.5, fontSize: 14, whiteSpace: "pre-line", color: "#1c1917" }}
          >
            {value}
          </Box>
        ),
      )}
    </Box>
  );
};

export const BiodataPage: React.FC = () => {
  const { personId = "" } = useParams<{ personId: string }>();
  const navigate = useNavigate();
  const [data, setData] = useState<BiodataData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [extras, setExtras] = useState<Extras>(EMPTY_EXTRAS);
  const [photoFailed, setPhotoFailed] = useState(false);
  const [exporting, setExporting] = useState(false);
  const [cropSrc, setCropSrc] = useState<string | null>(null);
  const paperRef = useRef<HTMLDivElement>(null);
  const footerLinkRef = useRef<HTMLAnchorElement>(null);

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    setError(null);
    setPhotoFailed(false);
    setExtras(loadExtras(personId));
    ApiService.getBiodata(personId)
      .then((d) => {
        if (cancelled) return;
        setData(d);
        // Gotra is already a custom field on the person; use it as the default.
        // Typed values win; otherwise fall back to whatever the tree records.
        setExtras((prev) => ({
          ...prev,
          gotra: prev.gotra || d.person.gotra || "",
          caste: prev.caste || d.person.casteName || "",
          gotraMother: prev.gotraMother || d.matriarchs?.mother?.gotra || "",
          gotraDadi: prev.gotraDadi || d.matriarchs?.paternalGrandmother?.gotra || "",
          gotraNani: prev.gotraNani || d.matriarchs?.maternalGrandmother?.gotra || "",
        }));
      })
      .catch((e: any) => {
        if (cancelled) return;
        setError(
          e?.status === 403
            ? "You can only create a biodata for yourself or for a relative you manage."
            : e?.message || "Could not load biodata",
        );
      })
      .finally(() => !cancelled && setLoading(false));
    return () => {
      cancelled = true;
    };
  }, [personId]);

  const saveExtras = (next: Extras) => {
    setExtras(next);
    try {
      localStorage.setItem(storageKey(personId), JSON.stringify(next));
    } catch {
      /* storage full or blocked: the form still works for this session */
    }
  };

  const onPhotoChosen = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = ""; // let the same file be picked again later
    if (!file) return;
    if (!file.type.startsWith("image/")) {
      setError("Please choose an image file");
      return;
    }
    try {
      // Keep a 1200px original so the framing can be adjusted again later.
      setCropSrc(await resizeImageToDataUrl(file, 1200));
    } catch (err: any) {
      setError(err?.message || "Could not use that photo");
    }
  };

  const setField = (key: keyof Extras) => (e: React.ChangeEvent<HTMLInputElement>) =>
    saveExtras({ ...extras, [key]: e.target.value });

  const onCropDone = (cropped: string) => {
    setPhotoFailed(false);
    // A freshly chosen file is the new source; re-adjusting reuses the old one.
    const source = cropSrc && cropSrc.startsWith("data:") ? cropSrc : extras.photoSource;
    saveExtras({ ...extras, photo: cropped, photoSource: source });
    setCropSrc(null);
  };

  const sections = useMemo(() => {
    if (!data) return [];
    const { person, parents, siblings, career } = data;
    const father = parents.find((p) => isMale(p.gender));
    const mother = parents.find((p) => isFemale(p.gender));
    const age = ageFrom(person.dob);
    const work = career
      ? [career.title, career.organization].filter(Boolean).join(", ")
      : "";
    const education = career
      ? [career.highestDegree, career.university].filter(Boolean).join(", ")
      : "";

    const siblingRows = siblings
      .filter((sib) => sib.isAlive !== false)
      .map((sib) => {
        const kind = isMale(sib.gender) ? "brother" : isFemale(sib.gender) ? "sister" : "";
        const a = parseDate(sib.dob);
        const b = parseDate(person.dob);
        const order = a && b ? (a < b ? "elder" : "younger") : "";
        const marital = sib.isMarried === undefined ? "" : sib.isMarried ? "married" : "unmarried";
        const tag = [kind, order, marital].filter(Boolean).join(", ");
        return tag ? `${displayName(sib)} (${tag})` : displayName(sib);
      })
      .join("\n");

    const m = data.matriarchs;
    const withName = (gotra: string, who?: { name: string; nameHindi?: string | null } | null) =>
      gotra && who ? `${gotra}  (${displayName(who)})` : gotra;

    const out: { title: string; rows: Row[] }[] = [
      {
        title: "PERSONAL DETAILS",
        rows: [
          ["Name", displayName(person)],
          ["Date of Birth", formatDate(person.dob) + (age !== null ? ` (${age} years)` : "")],
          ["Height", extras.height],
          ["Complexion", extras.complexion],
          ["Occupation", work],
          ["Education", education],
          ["Time of Birth", extras.birthTime],
          ["Place of Birth", person.birthPlaceName || ""],
          ["Blood Group", person.bloodGroup || ""],
          ["Diet", extras.diet],
          ["Annual Income", extras.income],
        ],
      },
      {
        title: "FAMILY DETAILS",
        rows: [
          ["Father", father ? displayName(father) : ""],
          ["Mother", mother ? displayName(mother) : ""],
          ["Siblings", siblingRows],
        ],
      },
      {
        title: "GOTRA",
        rows: [
          ["Self", extras.gotra],
          ["Mother's", withName(extras.gotraMother, m?.mother)],
          ["Dadi's", withName(extras.gotraDadi, m?.paternalGrandmother)],
          ["Nani's", withName(extras.gotraNani, m?.maternalGrandmother)],
        ],
      },
      {
        title: "RELIGION & HOROSCOPE",
        rows: [
          ["Religion", extras.religion],
          ["Caste", extras.caste],
          ["Rashi", extras.rashi],
          ["Manglik", extras.manglik],
        ],
      },
      { title: "ABOUT ME", rows: [["", extras.aboutMe]] },
      { title: "PARTNER EXPECTATIONS", rows: [["", extras.expectations]] },
      {
        title: "CONTACT",
        rows: [
          ["Contact Person", extras.contactName],
          ["Phone", extras.contactPhone],
          ["Address", extras.contactAddress],
        ],
      },
    ];
    return out;
  }, [data, extras]);

  const downloadPdf = async () => {
    if (!paperRef.current || !data) return;
    setExporting(true);
    try {
      // Loaded on demand: both libraries are large and only this button needs them.
      const [{ default: html2canvas }, { jsPDF }] = await Promise.all([
        import("html2canvas"),
        import("jspdf"),
      ]);
      const canvas = await html2canvas(paperRef.current, {
        scale: 2,
        backgroundColor: "#ffffff",
        useCORS: true,
      });
      const pdf = new jsPDF({ unit: "mm", format: "a4", orientation: "portrait" });
      const pageW = pdf.internal.pageSize.getWidth();
      const pageH = pdf.internal.pageSize.getHeight();
      const img = canvas.toDataURL("image/jpeg", 0.92);
      let drawW = pageW;
      let imgH = (canvas.height * pageW) / canvas.width;
      let drawX = 0;
      // A biodata is meant to be one page. Rounding (or a few extra lines) must
      // not push a sliver onto a second page, so content up to ~15% too tall is
      // scaled down to fit; anything longer flows onto further pages.
      const fitsAfterShrink = imgH > pageH && imgH <= pageH * 1.15;
      if (fitsAfterShrink) {
        const k = pageH / imgH;
        drawW = pageW * k;
        drawX = (pageW - drawW) / 2;
        imgH = pageH;
      }
      let offset = 0;
      pdf.addImage(img, "JPEG", drawX, 0, drawW, imgH);
      // 1 mm of slack so a hair of overflow never creates a blank page.
      while (imgH - offset > pageH + 1) {
        offset += pageH;
        pdf.addPage();
        pdf.addImage(img, "JPEG", drawX, -offset, drawW, imgH);
      }
      // html2canvas flattens the page to an image, so the footer link has to be
      // laid back over it as a real PDF link annotation.
      if (footerLinkRef.current && paperRef.current) {
        const paper = paperRef.current.getBoundingClientRect();
        const r = footerLinkRef.current.getBoundingClientRect();
        const k = drawW / paper.width; // px -> mm, honouring any shrink-to-fit
        const top = (r.top - paper.top) * k;
        const page = Math.floor(top / pageH) + 1;
        if (page <= pdf.getNumberOfPages()) {
          pdf.setPage(page);
          pdf.link(drawX + (r.left - paper.left) * k, top - (page - 1) * pageH, r.width * k, r.height * k, {
            url: APP_URL,
          });
        }
      }
      const safeName = data.person.name.replace(/[^a-z0-9]+/gi, "_").replace(/^_|_$/g, "");
      pdf.save(`Biodata_${safeName || "profile"}.pdf`);
    } catch (e: any) {
      setError(e?.message || "Could not create the PDF");
    } finally {
      setExporting(false);
    }
  };

  if (loading) {
    return (
      <Box sx={{ display: "flex", justifyContent: "center", py: 10 }}>
        <CircularProgress />
      </Box>
    );
  }

  if (!data) {
    return (
      <Container maxWidth="sm" sx={{ py: 6 }}>
        <Alert severity="error">{error || "Biodata not available"}</Alert>
      </Container>
    );
  }

  const photoSrc = extras.photo || data.person.photoUrl || "";
  const showPhoto = Boolean(photoSrc) && !photoFailed;

  const field = (
    key: keyof Extras,
    label: string,
    opts: { multiline?: boolean; select?: string[]; placeholder?: string } = {},
  ) => (
    <TextField
      key={key}
      size="small"
      fullWidth
      label={label}
      value={extras[key]}
      onChange={setField(key)}
      placeholder={opts.placeholder}
      multiline={opts.multiline}
      minRows={opts.multiline ? 3 : undefined}
      select={Boolean(opts.select)}
    >
      {opts.select?.map((o) => (
        <MenuItem key={o} value={o}>
          {o}
        </MenuItem>
      ))}
    </TextField>
  );

  return (
    <Container maxWidth="lg" sx={{ py: 3 }}>
      <PhotoCropDialog
        open={Boolean(cropSrc)}
        src={cropSrc}
        onCancel={() => setCropSrc(null)}
        onDone={onCropDone}
      />
      <Helmet>
        <title>Biodata – {data.person.name}</title>
      </Helmet>

      <Stack direction="row" alignItems="center" spacing={1} sx={{ mb: 2 }}>
        <Button onClick={() => navigate(-1)} startIcon={<ArrowBackIcon />}>
          Back
        </Button>
        <Typography variant="h5" sx={{ fontWeight: 700, flex: 1 }}>
          Marriage biodata
        </Typography>
        <Button
          variant="contained"
          startIcon={exporting ? <CircularProgress size={18} color="inherit" /> : <DownloadOutlinedIcon />}
          onClick={downloadPdf}
          disabled={exporting}
        >
          Download PDF
        </Button>
      </Stack>

      {error && (
        <Alert severity="error" sx={{ mb: 2 }} onClose={() => setError(null)}>
          {error}
        </Alert>
      )}

      <Alert severity="info" sx={{ mb: 3 }}>
        Details from the family tree are filled in automatically. The extra fields below
        are saved only on this device and are never uploaded.
      </Alert>

      <Box
        sx={{
          display: "grid",
          gridTemplateColumns: { xs: "1fr", md: "340px 1fr" },
          gap: 3,
          alignItems: "start",
        }}
      >
        <Stack
          spacing={1.75}
          sx={{
            p: 2.5,
            bgcolor: brand.surface,
            border: `1px solid ${brand.border}`,
            borderRadius: 3,
          }}
        >
          <Typography variant="subtitle1" sx={{ fontWeight: 700 }}>
            Add details
          </Typography>
          <Stack direction="row" spacing={1.5} alignItems="center">
            <Box
              sx={{
                width: 60,
                height: 76,
                flexShrink: 0,
                bgcolor: "#f1f5f9",
                border: `1px solid ${brand.border}`,
                borderRadius: 1,
                overflow: "hidden",
              }}
            >
              {showPhoto && (
                <Box
                  component="img"
                  src={photoSrc}
                  alt=""
                  sx={{ width: "100%", height: "100%", objectFit: "cover" }}
                />
              )}
            </Box>
            <Stack spacing={0.75} alignItems="flex-start">
              <Button
                size="small"
                variant="outlined"
                startIcon={<PhotoCameraOutlinedIcon />}
                component="label"
              >
                {showPhoto ? "Change photo" : "Add photo"}
                <input type="file" hidden accept="image/*" onChange={onPhotoChosen} />
              </Button>
              {showPhoto && (
                <Button
                  size="small"
                  onClick={() => setCropSrc(extras.photoSource || photoSrc)}
                >
                  Adjust
                </Button>
              )}
              {extras.photo && (
                <Button
                  size="small"
                  onClick={() => {
                    setPhotoFailed(false);
                    saveExtras({ ...extras, photo: "", photoSource: "" });
                  }}
                >
                  Use profile photo
                </Button>
              )}
            </Stack>
          </Stack>
          <Typography variant="caption" color="text.secondary" sx={{ mt: "-8px !important" }}>
            Only used for this biodata. Your profile photo is not changed.
          </Typography>
          {field("birthTime", "Time of birth", { placeholder: "e.g. 06:30 AM" })}
          {field("height", "Height", { placeholder: "e.g. 5 ft 8 in" })}
          {field("complexion", "Complexion", { select: ["Fair", "Wheatish", "Dark"] })}
          {field("diet", "Diet", {
            select: ["Vegetarian", "Non-vegetarian", "Eggetarian", "Vegan"],
          })}
          {field("religion", "Religion")}
          {field("caste", "Caste / Community")}
          {field("gotra", "Gotra (self)")}
          {field("gotraMother", "Mother's gotra")}
          {field("gotraDadi", "Dadi's gotra (father's mother)")}
          {field("gotraNani", "Nani's gotra (mother's mother)")}
          {field("rashi", "Rashi")}
          {field("manglik", "Manglik", { select: ["Yes", "No", "Anshik"] })}
          {field("income", "Annual income", { placeholder: "e.g. 12 LPA" })}
          {field("aboutMe", "About me", { multiline: true })}
          {field("expectations", "Partner expectations", { multiline: true })}
          {field("contactName", "Contact person", { placeholder: "e.g. Father" })}
          {field("contactPhone", "Contact phone")}
          {field("contactAddress", "Address", { multiline: true })}
        </Stack>

        {/* The paper is a fixed A4 width so the PDF matches the preview on any
            screen; narrow screens scroll sideways rather than reflow. */}
        <Box sx={{ overflowX: "auto", bgcolor: "#e7e5e4", p: { xs: 1, md: 2 }, borderRadius: 3 }}>
          <Box
            ref={paperRef}
            sx={{
              width: PAPER_WIDTH,
              minHeight: 1122,
              display: "flex",
              flexDirection: "column",
              position: "relative",
              overflow: "hidden",
              bgcolor: "#fff",
              p: "40px 44px",
              boxSizing: "border-box",
              fontFamily: '"Noto Sans", "Noto Sans Devanagari", Roboto, sans-serif',
              border: `3px double ${ACCENT}`,
              outlineOffset: -12,
            }}
          >
            {/* Faint brand mark behind the content. Low enough that text and the
                photo stay fully legible in print, but it survives a screenshot
                that crops the footer off. Same-origin image, so the PDF export
                can draw it without CORS. */}
            <Box
              component="img"
              src="/logo512.png"
              alt=""
              aria-hidden
              sx={{
                position: "absolute",
                top: "50%",
                left: "50%",
                width: 420,
                height: 420,
                transform: "translate(-50%, -50%)",
                opacity: 0.07,
                pointerEvents: "none",
                userSelect: "none",
              }}
            />
            <Box sx={{ textAlign: "center", mb: 3 }}>
              <Typography sx={{ fontSize: 13, color: ACCENT, letterSpacing: 3 }}>
                ॐ
              </Typography>
              <Typography sx={{ fontSize: 26, fontWeight: 800, color: ACCENT, letterSpacing: 2 }}>
                MARRIAGE BIODATA
              </Typography>
            </Box>

            <Box sx={{ display: "flex", gap: 3, alignItems: "flex-start" }}>
              <Box sx={{ flex: 1 }}>
                {sections.slice(0, 1).map((s) => (
                  <Section key={s.title} {...s} />
                ))}
              </Box>
              {showPhoto && (
                <Box
                  component="img"
                  src={photoSrc}
                  alt={data.person.name}
                  crossOrigin={extras.photo ? undefined : "anonymous"}
                  onError={() => setPhotoFailed(true)}
                  sx={{
                    width: 150,
                    height: 190,
                    objectFit: "cover",
                    border: `2px solid ${ACCENT}`,
                    flexShrink: 0,
                  }}
                />
              )}
            </Box>

            {sections.slice(1).map((s) => (
              <Section key={s.title} {...s} />
            ))}

            <Box sx={{ flex: 1 }} />
            <Box
              sx={{
                mt: 2,
                pt: 1.25,
                borderTop: `1px solid ${ACCENT}55`,
                textAlign: "center",
                fontSize: 12,
                color: "#57534e",
              }}
            >
              Biodata generated with <b style={{ color: ACCENT }}>Kinvia</b> — build and share
              your family tree at{" "}
              <a
                ref={footerLinkRef}
                href={APP_URL}
                style={{ color: ACCENT, fontWeight: 700, textDecoration: "none" }}
              >
                kinvia.in
              </a>
            </Box>
          </Box>
        </Box>
      </Box>
    </Container>
  );
};
