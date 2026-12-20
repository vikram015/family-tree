import React from "react";
import { Box, Chip, IconButton, Typography } from "@mui/material";
import VerifiedOutlinedIcon from "@mui/icons-material/VerifiedOutlined";
import PlaceOutlinedIcon from "@mui/icons-material/PlaceOutlined";
import CallOutlinedIcon from "@mui/icons-material/CallOutlined";
import PersonOutlineIcon from "@mui/icons-material/PersonOutline";
import AccountTreeOutlinedIcon from "@mui/icons-material/AccountTreeOutlined";
import SchoolOutlinedIcon from "@mui/icons-material/SchoolOutlined";
import FavoriteBorderIcon from "@mui/icons-material/FavoriteBorder";
import { BiodataView } from "./biodataModel";
import { Lang, label } from "./biodataI18n";
import { BIODATA_COLORS as C } from "./biodataTheme";

const ICONS: Record<string, React.ReactNode> = {
  personal: <PersonOutlineIcon fontSize="small" />,
  career: <SchoolOutlinedIcon fontSize="small" />,
  family: <AccountTreeOutlinedIcon fontSize="small" />,
  about: <FavoriteBorderIcon fontSize="small" />,
};

/** Short values sit two to a row (as in the design); long or multi-line ones take the full width. */
const isShort = (v: string) => v.length <= 26 && !v.includes("\n");

/**
 * The shareable biodata as a phone-sized card: this is what people see when it
 * is opened on a phone. The A4 sheet used for the PDF is a separate layout
 * (BiodataPaper) built from the same BiodataView.
 */
export const BiodataCard: React.FC<{
  view: BiodataView;
  lang: Lang;
  photoSrc: string;
  showSeal: boolean;
  onPhotoError: () => void;
}> = ({ view, lang, photoSrc, showSeal, onPhotoError }) => {
  const L = (k: Parameters<typeof label>[1]) => label(lang, k);

  return (
    <Box sx={{ display: "flex", flexDirection: "column", gap: 2, pb: 2 }}>
      {/* Identity */}
      <Box
        sx={{
          position: "relative",
          overflow: "hidden",
          bgcolor: C.card,
          border: `1px solid ${C.border}`,
          borderRadius: 4,
          boxShadow: C.shadow,
          p: 2.5,
          textAlign: "center",
        }}
      >
        {showSeal && (
          <Chip
            icon={<VerifiedOutlinedIcon sx={{ fontSize: 16, color: `${C.green} !important` }} />}
            label={view.sealText}
            size="small"
            sx={{
              mb: 2,
              maxWidth: "100%",
              bgcolor: C.blueSoft,
              color: C.blue,
              fontWeight: 700,
              fontSize: 10.5,
              letterSpacing: lang === "hi" ? 0 : 0.4,
              "& .MuiChip-label": { whiteSpace: "normal", py: 0.5 },
              height: "auto",
            }}
          />
        )}
        {photoSrc && (
          <Box
            sx={{
              width: 112,
              height: 112,
              mx: "auto",
              mb: 1.5,
              p: "3px",
              borderRadius: "50%",
              background: `linear-gradient(135deg, ${C.blue}, ${C.greenVibrant})`,
            }}
          >
            <Box
              component="img"
              src={photoSrc}
              alt={view.name}
              onError={onPhotoError}
              sx={{
                width: "100%",
                height: "100%",
                objectFit: "cover",
                borderRadius: "50%",
                border: "3px solid #fff",
                display: "block",
              }}
            />
          </Box>
        )}
        <Typography sx={{ fontSize: 26, fontWeight: 700, color: C.ink, lineHeight: 1.25 }}>
          {view.name}
        </Typography>
        {view.subtitle && (
          <Typography sx={{ color: C.muted, mt: 0.5 }}>{view.subtitle}</Typography>
        )}
        {view.place && (
          <Box sx={{ display: "inline-flex", alignItems: "center", gap: 0.5, color: C.slate, mt: 0.75 }}>
            <PlaceOutlinedIcon sx={{ fontSize: 18, color: C.blue }} />
            <Typography variant="body2">{view.place}</Typography>
          </Box>
        )}
        {view.chips.length > 0 && (
          <Box
            sx={{
              display: "flex",
              flexWrap: "wrap",
              justifyContent: "center",
              gap: 1,
              mt: 2,
              pt: 2,
              borderTop: `1px solid ${C.border}`,
            }}
          >
            {view.chips.map((c) => (
              <Chip
                key={c.text + c.tone}
                label={c.text}
                size="small"
                sx={{
                  fontWeight: 600,
                  bgcolor: c.tone === "green" ? C.greenSoft : C.blueSoft,
                  color: c.tone === "green" ? C.green : C.blue,
                }}
              />
            ))}
          </Box>
        )}
      </Box>

      {view.sections.map((s) => {
        const rows = s.rows.filter(([, v]) => v && v.trim());
        if (rows.length === 0) return null;
        return (
          <Box
            key={s.id}
            sx={{
              bgcolor: C.card,
              border: `1px solid ${C.border}`,
              borderRadius: 4,
              boxShadow: C.shadow,
              p: 2.5,
            }}
          >
            <Box
              sx={{
                display: "flex",
                alignItems: "center",
                gap: 1,
                color: C.blue,
                pb: 1.25,
                mb: 1.5,
                borderBottom: `1px solid ${C.border}`,
              }}
            >
              {ICONS[s.id]}
              <Typography sx={{ fontWeight: 700, fontSize: 18, color: C.ink }}>{s.title}</Typography>
            </Box>
            <Box sx={{ display: "grid", gridTemplateColumns: "1fr 1fr", columnGap: 2, rowGap: 1.75 }}>
              {rows.map(([k, v]) => (
                <Box key={k} sx={{ gridColumn: isShort(v) ? "auto" : "1 / -1", minWidth: 0 }}>
                  <Typography sx={{ fontSize: 12, color: C.muted, mb: 0.25 }}>{k}</Typography>
                  <Typography sx={{ whiteSpace: "pre-line", color: C.ink, overflowWrap: "anywhere" }}>
                    {v}
                  </Typography>
                </Box>
              ))}
            </Box>
          </Box>
        );
      })}

      {view.contact && (
        <Box
          sx={{
            bgcolor: C.card,
            border: `1px solid ${C.border}`,
            borderRadius: 4,
            boxShadow: C.shadow,
            p: 2.5,
            display: "flex",
            alignItems: "center",
            gap: 1.5,
          }}
        >
          <Box sx={{ flex: 1, minWidth: 0 }}>
            <Typography sx={{ fontSize: 12, color: C.muted }}>{L("inquiries")}</Typography>
            {view.contact.name && (
              <Typography sx={{ fontWeight: 700, color: C.ink }}>{view.contact.name}</Typography>
            )}
            {view.contact.phone && (
              <Typography sx={{ color: C.blue, fontWeight: 600 }}>{view.contact.phone}</Typography>
            )}
            {view.contact.address && (
              <Typography variant="body2" sx={{ color: C.slate, whiteSpace: "pre-line" }}>
                {view.contact.address}
              </Typography>
            )}
          </Box>
          {view.contact.phone && (
            <IconButton
              component="a"
              href={`tel:${view.contact.phone.replace(/[^\d+]/g, "")}`}
              aria-label={L("phone")}
              sx={{ bgcolor: C.greenSoft, color: C.green, width: 48, height: 48 }}
            >
              <CallOutlinedIcon />
            </IconButton>
          )}
        </Box>
      )}

      <Typography sx={{ textAlign: "center", fontSize: 12, color: C.muted, px: 2 }}>
        {L("footer")} <b style={{ color: C.blue }}>Kinvia</b> {L("footerTail")}{" "}
        <a href="https://kinvia.in" style={{ color: C.blue, fontWeight: 700, textDecoration: "none" }}>
          kinvia.in
        </a>
      </Typography>
    </Box>
  );
};
