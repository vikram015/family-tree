import React from "react";
import { Box, Typography } from "@mui/material";
import { BiodataView, Row } from "./biodataModel";
import { Lang, label } from "./biodataI18n";
import { PaperTemplate } from "./biodataTemplates";

export const PAPER_WIDTH = 794; // A4 at 96dpi
const APP_URL = "https://kinvia.in";

const headingSx = (t: PaperTemplate, hi: boolean) => {
  const base = {
    fontWeight: 700,
    fontSize: 15,
    mb: 1,
    letterSpacing: hi ? 0 : 0.5,
    textTransform: hi ? "none" : "uppercase",
  } as const;
  switch (t.heading) {
    case "bar":
      return { ...base, color: t.onAccent, bgcolor: t.accent, px: 1.5, py: 0.5 };
    case "pill":
      return { ...base, color: t.onAccent, bgcolor: t.accent, px: 2, py: 0.4, borderRadius: 99, display: "inline-block" };
    case "underline":
      return { ...base, color: t.accent, pb: 0.5, borderBottom: `2px solid ${t.accent}`, textAlign: "center" as const };
    default:
      return { ...base, color: t.accent, pb: 0.25, borderBottom: `1px solid ${t.accent}55` };
  }
};

const Section: React.FC<{ title: string; rows: Row[]; hi: boolean; t: PaperTemplate; compact?: boolean }> = ({
  title,
  rows,
  hi,
  t,
  compact,
}) => {
  const visible = rows.filter(([, v]) => v && v.trim());
  if (visible.length === 0) return null;
  return (
    <Box sx={{ mb: 2.5 }}>
      <Typography sx={headingSx(t, hi)}>{title}</Typography>
      {visible.map(([k, v]) =>
        compact ? (
          <Box key={k} sx={{ py: 0.75, px: 0.5 }}>
            <Box sx={{ fontSize: 12.5, color: t.labelInk, fontWeight: 600 }}>{k}</Box>
            <Box sx={{ fontSize: 16, whiteSpace: "pre-line", color: t.ink, overflowWrap: "anywhere" }}>{v}</Box>
          </Box>
        ) : (
          <Box key={k} sx={{ display: "flex", py: 0.4, px: 1.5, fontSize: 14 }}>
            <Box sx={{ width: 190, flexShrink: 0, color: t.labelInk, fontWeight: 600 }}>{k}</Box>
            <Box sx={{ width: 16, flexShrink: 0 }}>:</Box>
            <Box sx={{ flex: 1, whiteSpace: "pre-line", color: t.ink }}>{v}</Box>
          </Box>
        ),
      )}
    </Box>
  );
};

/**
 * The A4 sheet that becomes the PDF. A fixed width, so the PDF matches on any
 * device; it is rendered off-screen and only ever captured, never shown.
 */
export const BiodataPaper = React.forwardRef<
  HTMLDivElement,
  {
    view: BiodataView;
    lang: Lang;
    photoSrc: string;
    photoIsLocal: boolean;
    footerLinkRef?: React.Ref<HTMLAnchorElement>;
    template: PaperTemplate;
    /** Phone-width layout for the on-screen preview. The PDF always uses the A4 layout. */
    compact?: boolean;
  }
>(({ view, lang, photoSrc, photoIsLocal, footerLinkRef, template: t, compact }, ref) => {
  const ACCENT = t.accent;
  const hi = lang === "hi";
  const L = (k: Parameters<typeof label>[1]) => label(lang, k);

  // The name leads the first section, next to the photo.
  const [first, ...rest] = view.sections;
  const firstRows: Row[] = [[L("name"), view.name], ...first.rows];

  return (
    <Box
      ref={ref}
      sx={{
        width: compact ? "100%" : PAPER_WIDTH,
        minHeight: compact ? 0 : 1122,
        display: "flex",
        flexDirection: "column",
        position: "relative",
        // A stacking context, so the watermark (z-index -1) sits above this
        // sheet's white background but under all of the content.
        zIndex: 0,
        overflow: "hidden",
        bgcolor: t.paperBg,
        p: compact ? "24px 18px" : "40px 44px",
        boxSizing: "border-box",
        fontFamily: t.fontFamily,
        border: t.border === "none" ? "none" : `${t.border === "double" ? 3 : 2}px ${t.border} ${ACCENT}`,
      }}
    >
      {/* Faint brand mark behind the content: low enough to keep print legible,
          present enough to survive a screenshot that crops the footer. */}
      <Box
        component="img"
        src="/logo512.png"
        alt=""
        aria-hidden
        sx={{
          position: "absolute",
          top: "50%",
          left: "50%",
          width: compact ? 260 : 420,
          height: compact ? 260 : 420,
          transform: "translate(-50%, -50%)",
          opacity: 0.07,
          zIndex: -1,
          pointerEvents: "none",
        }}
      />
      <Box sx={{ textAlign: "center", mb: 3 }}>
        {t.ornament && <Typography sx={{ fontSize: 13, color: ACCENT, letterSpacing: 3 }}>{t.ornament}</Typography>}
        <Typography
          sx={{ fontSize: compact ? 22 : 26, fontWeight: 700, color: ACCENT, letterSpacing: hi ? 0 : 2, textTransform: hi ? "none" : "uppercase" }}
        >
          {L("title")}
        </Typography>
      </Box>

      <Box sx={{ display: "flex", flexDirection: compact ? "column" : "row", gap: compact ? 2 : 3, alignItems: compact ? "stretch" : "flex-start" }}>
        <Box sx={{ flex: 1 }}>
          <Section title={L("personalDetails")} rows={firstRows} hi={hi} t={t} compact={compact} />
        </Box>
        {photoSrc && (
          <Box
            component="img"
            src={photoSrc}
            alt=""
            crossOrigin={photoIsLocal ? undefined : "anonymous"}
            sx={{
              width: 150,
              height: t.roundPhoto ? 150 : 190,
              objectFit: "cover",
              border: `2px solid ${ACCENT}`,
              borderRadius: t.roundPhoto ? "50%" : 0,
              flexShrink: 0,
              ...(compact ? { order: -1, alignSelf: "center", width: 130, height: t.roundPhoto ? 130 : 165 } : {}),
            }}
          />
        )}
      </Box>

      {rest.map((s) => (
        <Section key={s.id} title={s.title} rows={s.rows} hi={hi} t={t} compact={compact} />
      ))}
      {view.contact && (
        <Section
          title={L("contactHeading")}
          hi={hi}
          t={t}
          compact={compact}
          rows={[
            [L("contactPerson"), view.contact.name],
            [L("phone"), view.contact.phone],
            [L("address"), view.contact.address],
          ]}
        />
      )}

      <Box sx={{ flex: 1 }} />
      <Box
        sx={{ mt: 2, pt: 1.25, borderTop: `1px solid ${ACCENT}55`, textAlign: "center", fontSize: compact ? 13 : 12, color: t.labelInk }}
      >
        {L("footer")} <b style={{ color: ACCENT }}>Kinvia</b> {L("footerTail")}{" "}
        <a ref={footerLinkRef} href={APP_URL} style={{ color: ACCENT, fontWeight: 700, textDecoration: "none" }}>
          kinvia.in
        </a>
      </Box>
    </Box>
  );
});
BiodataPaper.displayName = "BiodataPaper";
