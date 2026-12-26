import React, { useEffect, useMemo, useRef, useState } from "react";
import { Helmet } from "react-helmet-async";
import { useNavigate, useParams } from "react-router-dom";
import {
  Alert,
  Box,
  Button,
  CircularProgress,
  Container,
  Drawer,
  IconButton,
  ToggleButton,
  ToggleButtonGroup,
  useMediaQuery,
  Typography,
} from "@mui/material";
import CloseIcon from "@mui/icons-material/Close";
import ArrowBackIcon from "@mui/icons-material/ArrowBack";
import EditOutlinedIcon from "@mui/icons-material/EditOutlined";
import DownloadOutlinedIcon from "@mui/icons-material/DownloadOutlined";
import ShareOutlinedIcon from "@mui/icons-material/ShareOutlined";
import { ApiService, BiodataData } from "../../services/apiService";
import { PhotoCropDialog } from "./PhotoCropDialog";
import { BiodataForm } from "./BiodataForm";
import { BiodataCard } from "./BiodataCard";
import { BiodataPaper } from "./BiodataPaper";
import { BiodataTemplatePicker, ScaledSheet } from "./BiodataTemplatePicker";
import { CARD_TEMPLATE_ID, DEFAULT_TEMPLATE_ID, PAPER_TEMPLATES, templateById } from "./biodataTemplates";
import { EMPTY_EXTRAS, Extras, buildBiodata } from "./biodataModel";
import { Lang, label } from "./biodataI18n";
import { BIODATA_COLORS as C } from "./biodataTheme";

/**
 * A marriage biodata, built from what the tree already knows.
 *
 * Name, birth details, career and the whole family section come from the
 * server (`/api/biodata/person/:id`), with Hindi names where the tree has them.
 * The handful of fields the app does not store (height, rashi, income, ...)
 * are typed here and kept only in this browser (localStorage), never sent
 * anywhere. The PDF is rendered client-side, so nothing about the person leaves
 * the device except the read of their own data.
 *
 * Two screens, mobile first: a form, then a phone-sized preview card that can be
 * downloaded as an A4 PDF or shared on WhatsApp, in English or Hindi.
 */

// v2: server-supplied values (gotra, caste) are no longer copied into the saved
// extras, so they can follow the chosen language. v1 copies are cleaned up on load.
const storageKey = (personId: string) => `kinvia.biodata.v2.extras.${personId}`;
const legacyKey = (personId: string) => `kinvia.biodata.extras.${personId}`;
const LANG_KEY = "kinvia.biodata.lang";
const TEMPLATE_KEY = "kinvia.biodata.template";

function loadTemplate(): string {
  try {
    const id = localStorage.getItem(TEMPLATE_KEY);
    return id === CARD_TEMPLATE_ID || PAPER_TEMPLATES.some((t) => t.id === id) ? (id as string) : CARD_TEMPLATE_ID;
  } catch {
    return CARD_TEMPLATE_ID;
  }
}

function loadExtras(personId: string): Extras {
  try {
    const raw = localStorage.getItem(storageKey(personId)) ?? localStorage.getItem(legacyKey(personId));
    return raw ? { ...EMPTY_EXTRAS, ...JSON.parse(raw) } : EMPTY_EXTRAS;
  } catch {
    return EMPTY_EXTRAS;
  }
}

function loadLang(): Lang {
  try {
    return localStorage.getItem(LANG_KEY) === "hi" ? "hi" : "en";
  } catch {
    return "en";
  }
}

/**
 * Shrink a chosen photo before keeping it. A phone photo is several MB, which
 * would overflow localStorage and slow the PDF; 600px on the long side is plenty
 * for the photo slot.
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

export const BiodataPage: React.FC = () => {
  const { personId = "" } = useParams<{ personId: string }>();
  const navigate = useNavigate();
  const [data, setData] = useState<BiodataData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [extras, setExtras] = useState<Extras>(EMPTY_EXTRAS);
  const [lang, setLang] = useState<Lang>(loadLang);
  const [templateId, setTemplateId] = useState<string>(loadTemplate);
  const [drawerOpen, setDrawerOpen] = useState(false);
  // Wide screens show the preview beside the form instead of in a drawer.
  const wide = useMediaQuery("(min-width:900px)");
  const [mode, setMode] = useState<"edit" | "preview">("edit");
  const [photoFailed, setPhotoFailed] = useState(false);
  const [busy, setBusy] = useState<"pdf" | "share" | null>(null);
  const [cropSrc, setCropSrc] = useState<string | null>(null);
  const paperRef = useRef<HTMLDivElement>(null);
  const footerLinkRef = useRef<HTMLAnchorElement>(null);

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    setError(null);
    setPhotoFailed(false);
    setMode("edit");
    setExtras(loadExtras(personId));
    ApiService.getBiodata(personId)
      .then((d) => {
        if (cancelled) return;
        setData(d);
        // Earlier versions copied the tree's gotra/caste into the saved extras.
        // Drop those copies so they follow the language again; anything the
        // person actually typed differs from the tree's value and is kept.
        const m = d.matriarchs;
        const treeValue: Partial<Record<keyof Extras, string | null | undefined>> = {
          gotra: d.person.gotra,
          caste: d.person.casteName,
          gotraMother: m?.mother?.gotra,
          gotraDadi: m?.paternalGrandmother?.gotra,
          gotraNani: m?.maternalGrandmother?.gotra,
        };
        setExtras((prev) => {
          const next = { ...prev };
          (Object.keys(treeValue) as (keyof Extras)[]).forEach((k) => {
            if (treeValue[k] && next[k] === treeValue[k]) (next as any)[k] = "";
          });
          return next;
        });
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

  const changeLang = (next: Lang | null) => {
    if (!next) return;
    setLang(next);
    try {
      localStorage.setItem(LANG_KEY, next);
    } catch {
      /* ignore */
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

  const onCropDone = (cropped: string) => {
    setPhotoFailed(false);
    // A freshly chosen file is the new source; re-adjusting reuses the old one.
    const source = cropSrc && cropSrc.startsWith("data:") ? cropSrc : extras.photoSource;
    saveExtras({ ...extras, photo: cropped, photoSource: source, noPhoto: false });
    setCropSrc(null);
  };

  const view = useMemo(() => (data ? buildBiodata(data, extras, lang) : null), [data, extras, lang]);

  /** Render the A4 sheet to a PDF. Shared by Download and Share. */
  const makePdf = async (): Promise<{ blob: Blob; filename: string }> => {
    if (!paperRef.current || !data) throw new Error("Nothing to export yet");
    // Devanagari glyphs come from a web font; draw only once it is in.
    await (document as any).fonts?.ready;
    // Loaded on demand: both libraries are large and only export needs them.
    const [{ default: html2canvas }, { jsPDF }] = await Promise.all([import("html2canvas"), import("jspdf")]);
    const canvas = await html2canvas(paperRef.current, { scale: 2, backgroundColor: "#ffffff", useCORS: true });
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
    if (imgH > pageH && imgH <= pageH * 1.15) {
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
    // html2canvas flattens the page to an image, so the footer link is laid back
    // over it as a real PDF link annotation.
    if (footerLinkRef.current && paperRef.current) {
      const paper = paperRef.current.getBoundingClientRect();
      const r = footerLinkRef.current.getBoundingClientRect();
      const k = drawW / paper.width; // px -> mm, honouring any shrink-to-fit
      const top = (r.top - paper.top) * k;
      const page = Math.floor(top / pageH) + 1;
      if (page <= pdf.getNumberOfPages()) {
        pdf.setPage(page);
        pdf.link(drawX + (r.left - paper.left) * k, top - (page - 1) * pageH, r.width * k, r.height * k, {
          url: "https://kinvia.in",
        });
      }
    }
    const safeName = data.person.name.replace(/[^a-z0-9]+/gi, "_").replace(/^_|_$/g, "");
    return {
      blob: pdf.output("blob"),
      filename: `Biodata_${safeName || "profile"}${lang === "hi" ? "_Hindi" : ""}.pdf`,
    };
  };

  const saveBlob = (blob: Blob, filename: string) => {
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = filename;
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 10_000);
  };

  const downloadPdf = async () => {
    setBusy("pdf");
    try {
      const { blob, filename } = await makePdf();
      saveBlob(blob, filename);
    } catch (e: any) {
      setError(e?.message || "Could not create the PDF");
    } finally {
      setBusy(null);
    }
  };

  /**
   * Share on WhatsApp. Where the phone can share files (Android, iOS) the PDF
   * itself is handed to the share sheet; elsewhere a short text message opens
   * in WhatsApp. The text leaves out phone number and address on purpose.
   */
  const shareWhatsApp = async () => {
    if (!view) return;
    setBusy("share");
    try {
      const { blob, filename } = await makePdf();
      const file = new File([blob], filename, { type: "application/pdf" });
      const nav = navigator as any;
      if (nav.canShare?.({ files: [file] })) {
        await nav.share({ files: [file], text: view.shareText });
        return;
      }
      const text = `${view.shareText}\n\n${label(lang, "footer")} Kinvia — https://kinvia.in`;
      window.open(`https://wa.me/?text=${encodeURIComponent(text)}`, "_blank", "noopener");
    } catch (e: any) {
      if (e?.name !== "AbortError") setError(e?.message || "Could not share the biodata");
    } finally {
      setBusy(null);
    }
  };

  if (loading) {
    return (
      <Box sx={{ display: "flex", justifyContent: "center", py: 10 }}>
        <CircularProgress />
      </Box>
    );
  }

  if (!data || !view) {
    return (
      <Container maxWidth="sm" sx={{ py: 6 }}>
        <Alert severity="error">{error || "Biodata not available"}</Alert>
      </Container>
    );
  }

  const photoSrc = extras.photo || data.person.photoUrl || "";
  // `hasPhoto`: there is an image to offer. `showPhoto`: it goes on the page.
  const hasPhoto = Boolean(photoSrc) && !photoFailed;
  const showPhoto = hasPhoto && !extras.noPhoto;
  const preview = mode === "preview";
  const sideBySide = wide && !preview;
  const isCard = templateId === CARD_TEMPLATE_ID;
  // The PDF is always an A4 sheet; "Card" is the on-screen look only, so it exports as the default sheet.
  const sheet = templateById(isCard ? DEFAULT_TEMPLATE_ID : templateId);
  const previewBody = isCard ? (
    <BiodataCard
      view={view}
      lang={lang}
      photoSrc={showPhoto ? photoSrc : ""}
      showSeal={extras.showSeal}
      onPhotoError={() => setPhotoFailed(true)}
    />
  ) : (
    wide ? (
      // The A4 sheet, shrunk to fit: a faithful look at the PDF.
      <ScaledSheet>
        <BiodataPaper
          view={view}
          lang={lang}
          photoSrc={showPhoto ? photoSrc : ""}
          photoIsLocal={Boolean(extras.photo)}
          template={sheet}
        />
      </ScaledSheet>
    ) : (
      // On a phone the A4 sheet would shrink to unreadable text, so show the same
      // template laid out at phone width. The PDF is still the A4 sheet.
      <Box sx={{ boxShadow: C.shadow, border: `1px solid ${C.border}` }}>
        <BiodataPaper
          compact
          view={view}
          lang={lang}
          photoSrc={showPhoto ? photoSrc : ""}
          photoIsLocal={Boolean(extras.photo)}
          template={sheet}
        />
      </Box>
    )
  );
  const actionButtons = (
    <>
              <Button
        fullWidth
        variant="outlined"
        disabled={busy !== null}
        onClick={downloadPdf}
        startIcon={busy === "pdf" ? <CircularProgress size={18} /> : <DownloadOutlinedIcon />}
        sx={{ borderRadius: 3, py: 1.25, textTransform: "none", fontWeight: 700, borderColor: C.border, color: C.ink }}
      >
        {label(lang, "download")}
      </Button>
      <Button
        fullWidth
        variant="contained"
        disabled={busy !== null}
        onClick={shareWhatsApp}
        startIcon={busy === "share" ? <CircularProgress size={18} color="inherit" /> : <ShareOutlinedIcon />}
        sx={{ borderRadius: 3, py: 1.25, textTransform: "none", fontWeight: 700, bgcolor: C.blue }}
      >
        {label(lang, "shareWhatsApp")}
      </Button>
    </>
  );
  // The A4 sheet for the PDF. Off-screen, never shown.
  const offscreenPaper = (
  <Box sx={{ position: "fixed", left: -10000, top: 0, pointerEvents: "none" }} aria-hidden>
    <BiodataPaper
      ref={paperRef}
      view={view}
      lang={lang}
      photoSrc={showPhoto ? photoSrc : ""}
      photoIsLocal={Boolean(extras.photo)}
      footerLinkRef={footerLinkRef}
      template={sheet}
    />
  </Box>
  );
  const chooseTemplate = (id: string) => {
    setTemplateId(id);
    try {
      localStorage.setItem(TEMPLATE_KEY, id);
    } catch {
      /* private mode: the choice just lasts for this visit */
    }
  };

  return (
    <Box sx={{ bgcolor: C.canvas, minHeight: "100%" }}>
      <PhotoCropDialog open={Boolean(cropSrc)} src={cropSrc} onCancel={() => setCropSrc(null)} onDone={onCropDone} />
      {!preview && !wide && (
        <>
          {/* A tab on the right edge of the screen that slides the live preview in. */}
          <Box
            component="button"
            type="button"
            onClick={() => setDrawerOpen(true)}
            aria-label="Preview biodata"
            sx={{
              position: "fixed",
              right: 0,
              top: "45%",
              zIndex: 4,
              border: 0,
              cursor: "pointer",
              bgcolor: C.blue,
              color: "#fff",
              fontWeight: 700,
              fontSize: 14,
              letterSpacing: 1,
              py: 2,
              px: 1,
              borderRadius: "12px 0 0 12px",
              boxShadow: "-2px 2px 10px rgba(15,23,42,0.25)",
              writingMode: "vertical-rl",
            }}
          >
            Preview
          </Box>
          <Drawer
            anchor="right"
            open={drawerOpen}
            onClose={() => setDrawerOpen(false)}
            PaperProps={{ sx: { width: "min(92vw, 460px)", bgcolor: C.canvas } }}
          >
            <Box sx={{ display: "flex", alignItems: "center", px: 2, py: 1, borderBottom: `1px solid ${C.border}` }}>
              <Typography sx={{ fontWeight: 700, flex: 1, color: C.ink }}>Preview</Typography>
              <IconButton onClick={() => setDrawerOpen(false)} aria-label="Close preview" edge="end">
                <CloseIcon />
              </IconButton>
            </Box>
            <Box sx={{ p: 2, overflowY: "auto" }}>
              <BiodataTemplatePicker value={templateId} onChange={chooseTemplate} />
              {previewBody}
            </Box>
            <Box sx={{ display: "flex", gap: 1.5, p: 1.5, borderTop: `1px solid ${C.border}`, bgcolor: "#fff" }}>
              {actionButtons}
            </Box>
          </Drawer>
        </>
      )}
      {(preview || drawerOpen || sideBySide) && offscreenPaper}
      <Helmet>
        <title>Biodata – {data.person.name}</title>
      </Helmet>

      <Box
        sx={
          sideBySide
            ? { display: "flex", alignItems: "flex-start", justifyContent: "center", gap: 4, maxWidth: 1240, mx: "auto", px: 3 }
            : undefined
        }
      >
      <Box sx={sideBySide ? { flex: "0 0 560px", minWidth: 0 } : undefined}>
      <Container maxWidth="sm" sx={{ pt: 1.5 }}>
        {/* Page controls, not a header: the app already has one above and a tab bar below. */}
        <Box sx={{ display: "flex", alignItems: "center", gap: 0.5 }}>
          <IconButton onClick={() => (preview ? setMode("edit") : navigate(-1))} aria-label="Back" edge="start">
            <ArrowBackIcon />
          </IconButton>
          <Typography sx={{ fontWeight: 700, fontSize: 18, flex: 1, color: C.ink }} noWrap>
            {preview ? label(lang, "title") : "Create Marriage Biodata"}
          </Typography>
          <ToggleButtonGroup
            exclusive
            size="small"
            value={lang}
            onChange={(_, v) => changeLang(v)}
            aria-label="Biodata language"
            sx={{ "& .MuiToggleButton-root": { px: 1.25, py: 0.25, textTransform: "none", fontWeight: 700 } }}
          >
            <ToggleButton value="en">EN</ToggleButton>
            <ToggleButton value="hi">हिं</ToggleButton>
          </ToggleButtonGroup>
          {preview && (
            <IconButton onClick={() => setMode("edit")} aria-label="Edit" sx={{ color: C.blue }}>
              <EditOutlinedIcon />
            </IconButton>
          )}
        </Box>
      </Container>

      <Container maxWidth="sm" sx={{ pt: 2, pb: preview ? 11 : 1 }}>
        {error && (
          <Alert severity="error" sx={{ mb: 2 }} onClose={() => setError(null)}>
            {error}
          </Alert>
        )}

        {preview && <BiodataTemplatePicker value={templateId} onChange={chooseTemplate} />}
        {preview ? (
          previewBody
        ) : (
          <BiodataForm
            data={data}
            extras={extras}
            photoSrc={photoSrc}
            hasPhoto={hasPhoto}
            onField={(key, value) => saveExtras({ ...extras, [key]: value })}
            onToggle={(key, value) => saveExtras({ ...extras, [key]: value })}
            onPhotoChosen={onPhotoChosen}
            onAdjustPhoto={() => setCropSrc(extras.photoSource || photoSrc)}
            onResetPhoto={() => {
              setPhotoFailed(false);
              saveExtras({ ...extras, photo: "", photoSource: "" });
            }}
          />
        )}
      </Container>

      </Box>
      {sideBySide && (
        <Box
          sx={{
            flex: 1,
            minWidth: 0,
            maxWidth: 640,
            position: "sticky",
            top: 16,
            mt: 2,
            maxHeight: "calc(100vh - 32px)",
            display: "flex",
            flexDirection: "column",
            bgcolor: "#fff",
            border: `1px solid ${C.border}`,
            borderRadius: 4,
            boxShadow: C.shadow,
            overflow: "hidden",
          }}
        >
          <Typography sx={{ fontWeight: 700, color: C.ink, px: 2, py: 1.5, borderBottom: `1px solid ${C.border}` }}>
            Live preview
          </Typography>
          <Box sx={{ p: 2, overflowY: "auto", flex: 1, bgcolor: C.canvas }}>
            <BiodataTemplatePicker value={templateId} onChange={chooseTemplate} />
            {previewBody}
          </Box>
          <Box sx={{ display: "flex", gap: 1.5, p: 1.5, borderTop: `1px solid ${C.border}`, bgcolor: "#fff" }}>
            {actionButtons}
          </Box>
        </Box>
      )}
      </Box>

      {preview && (
        <>
          {/* Fixed above the app's bottom tab bar (--kinvia-bottom-nav is set while it
              is mounted), not at the screen edge where the tab bar would cover it. */}
          <Box
            sx={{
              position: "fixed",
              left: 0,
              right: 0,
              bottom: "var(--kinvia-bottom-nav, env(safe-area-inset-bottom, 0px))",
              zIndex: 3,
              bgcolor: "#fff",
              borderTop: `1px solid ${C.border}`,
            }}
          >
            <Container maxWidth="sm" sx={{ display: "flex", gap: 1.5, py: 1.5 }}>
              {actionButtons}
            </Container>
          </Box>
        </>
      )}
    </Box>
  );
};
