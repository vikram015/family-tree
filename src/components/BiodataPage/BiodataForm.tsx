import React from "react";
import {
  Box,
  Button,
  Chip,
  FormControlLabel,
  MenuItem,
  Stack,
  Switch,
  TextField,
  Typography,
} from "@mui/material";
import CheckCircleOutlineIcon from "@mui/icons-material/CheckCircleOutline";
import PhotoCameraOutlinedIcon from "@mui/icons-material/PhotoCameraOutlined";
import LockOutlinedIcon from "@mui/icons-material/LockOutlined";
import VerifiedUserOutlinedIcon from "@mui/icons-material/VerifiedUserOutlined";
import { BiodataData } from "../../services/apiService";
import { Extras } from "./biodataModel";
import { CHOICES, formatDate, ageFrom, isFemale, isMale, personName, siblingTag } from "./biodataI18n";
import { BIODATA_COLORS as C } from "./biodataTheme";

const SYNCED = (
  <Chip
    icon={<CheckCircleOutlineIcon sx={{ fontSize: 16, color: `${C.green} !important` }} />}
    label="Synced from Tree"
    size="small"
    sx={{ bgcolor: C.greenSoft, color: C.green, fontWeight: 600 }}
  />
);

const Card: React.FC<{ id: string; title: string; right?: React.ReactNode; children: React.ReactNode }> = ({
  id,
  title,
  right,
  children,
}) => (
  <Box
    id={`bio-${id}`}
    sx={{
      scrollMarginTop: 56,
      bgcolor: C.card,
      border: `1px solid ${C.border}`,
      borderRadius: 4,
      boxShadow: C.shadow,
      p: 2.5,
    }}
  >
    <Box sx={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 1, mb: 2 }}>
      <Typography sx={{ fontWeight: 700, fontSize: 20, color: C.ink }}>{title}</Typography>
      {right}
    </Box>
    <Stack spacing={2}>{children}</Stack>
  </Box>
);

/**
 * A value the tree already supplies: shown, not typed. Drawn as a read-only
 * outlined field so its label sits on the border like the editable inputs.
 */
const Synced: React.FC<{ label: string; value: string }> = ({ label, value }) =>
  value ? (
    <TextField
      size="small"
      fullWidth
      label={label}
      value={value}
      multiline
      InputLabelProps={{ shrink: true }}
      InputProps={{ readOnly: true }}
      sx={{
        "& .MuiOutlinedInput-root": { bgcolor: C.tint, borderRadius: 2 },
        "& .MuiInputBase-input": { cursor: "default", whiteSpace: "pre-line" },
      }}
    />
  ) : null;

export const BiodataForm: React.FC<{
  data: BiodataData;
  extras: Extras;
  photoSrc: string;
  hasPhoto: boolean;
  onField: (key: keyof Extras, value: string) => void;
  onToggle: (key: "noPhoto" | "showSeal", value: boolean) => void;
  onPhotoChosen: (e: React.ChangeEvent<HTMLInputElement>) => void;
  onAdjustPhoto: () => void;
  onResetPhoto: () => void;
}> = ({ data, extras, photoSrc, hasPhoto, onField, onToggle, onPhotoChosen, onAdjustPhoto, onResetPhoto }) => {
  const { person, parents, siblings, career, matriarchs: m } = data;
  const father = parents.find((p) => isMale(p.gender));
  const mother = parents.find((p) => isFemale(p.gender));
  const dob = extras.dob || person.dob;
  const age = ageFrom(dob);
  const siblingText = siblings
    .filter((s) => s.isAlive !== false)
    .map((s) => {
      const tag = siblingTag("en", s, dob);
      return tag ? `${personName("en", s)} (${tag})` : personName("en", s);
    })
    .join("\n");

  const input = (
    key: keyof Extras,
    label: string,
    opts: {
      placeholder?: string;
      multiline?: boolean;
      select?: { value: string; en: string }[];
      helper?: string;
      /** Shown when nothing has been chosen yet (what the tree implies). */
      fallback?: string;
    } = {},
  ) => (
    <TextField
      key={key}
      size="small"
      fullWidth
      label={label}
      value={(extras[key] as string) || opts.fallback || ""}
      onChange={(e) => onField(key, e.target.value)}
      placeholder={opts.placeholder}
      helperText={opts.helper}
      multiline={opts.multiline}
      minRows={opts.multiline ? 3 : undefined}
      select={Boolean(opts.select)}
      InputLabelProps={{ shrink: true }}
      sx={{ "& .MuiOutlinedInput-root": { bgcolor: C.canvas, borderRadius: 2 } }}
    >
      {opts.select && (
        <MenuItem value="">
          <em>Not set</em>
        </MenuItem>
      )}
      {opts.select?.map((o) => (
        <MenuItem key={o.value} value={o.value}>
          {o.en}
        </MenuItem>
      ))}
    </TextField>
  );

  const goTo = (id: string) =>
    document.getElementById(`bio-${id}`)?.scrollIntoView({ behavior: "smooth", block: "start" });

  return (
    <Stack spacing={2}>
      {/* Who this is for */}
      <Box sx={{ bgcolor: C.blueSoft, border: `1px solid #dbe4ff`, borderRadius: 4, p: 1.75 }}>
        <Typography sx={{ fontSize: 12, color: C.blue, fontWeight: 600, mb: 1 }}>
          Auto-filled from your family tree
        </Typography>
        <Stack direction="row" spacing={1.5} alignItems="center" sx={{ bgcolor: "#fff", borderRadius: 3, p: 1.25 }}>
          <Box
            sx={{
              width: 56,
              height: 56,
              borderRadius: "50%",
              overflow: "hidden",
              bgcolor: "#f1f5f9",
              flexShrink: 0,
              opacity: extras.noPhoto ? 0.4 : 1,
            }}
          >
            {hasPhoto && (
              <Box component="img" src={photoSrc} alt="" sx={{ width: "100%", height: "100%", objectFit: "cover" }} />
            )}
          </Box>
          <Box sx={{ flex: 1, minWidth: 0 }}>
            <Typography sx={{ fontWeight: 700, color: C.ink }} noWrap>
              {person.name}
            </Typography>
            {person.nameHindi && (
              <Typography variant="body2" sx={{ color: C.muted }} noWrap>
                {person.nameHindi}
              </Typography>
            )}
          </Box>
          <Button size="small" component="label" startIcon={<PhotoCameraOutlinedIcon />}>
            {hasPhoto ? "Change" : "Add photo"}
            <input type="file" hidden accept="image/*" onChange={onPhotoChosen} />
          </Button>
        </Stack>
        <Stack direction="row" spacing={1} alignItems="center" sx={{ mt: 1, flexWrap: "wrap" }}>
          <FormControlLabel
            sx={{ m: 0 }}
            control={
              <Switch
                size="small"
                checked={!extras.noPhoto}
                disabled={!hasPhoto}
                onChange={(e) => onToggle("noPhoto", !e.target.checked)}
              />
            }
            label={<Typography variant="body2">Include photo</Typography>}
          />
          {hasPhoto && (
            <Button size="small" onClick={onAdjustPhoto}>
              Adjust
            </Button>
          )}
          {extras.photo && (
            <Button size="small" onClick={onResetPhoto}>
              Use profile photo
            </Button>
          )}
        </Stack>
        <Typography variant="caption" sx={{ color: C.muted }}>
          The photo is used only on this biodata and never uploaded.
        </Typography>
      </Box>

      {/* Section jump chips */}
      <Box
        sx={{
          display: "flex",
          gap: 1,
          overflowX: "auto",
          position: "sticky",
          top: 0,
          zIndex: 2,
          bgcolor: C.canvas,
          py: 1,
          mx: -2,
          px: 2,
          "&::-webkit-scrollbar": { display: "none" },
        }}
      >
        {[
          ["personal", "1. Personal"],
          ["family", "2. Family"],
          ["career", "3. Career"],
          ["about", "4. About"],
          ["contact", "5. Contact"],
        ].map(([id, text], i) => (
          <Chip
            key={id}
            label={text}
            onClick={() => goTo(id)}
            clickable
            sx={{
              fontWeight: 600,
              flexShrink: 0,
              bgcolor: i === 0 ? C.blue : "#fff",
              color: i === 0 ? "#fff" : C.ink,
              border: `1px solid ${i === 0 ? C.blue : C.border}`,
            }}
          />
        ))}
      </Box>

      <Card id="personal" title="Personal Details" right={SYNCED}>
        <Synced label="Full name" value={person.name + (person.nameHindi ? ` (${person.nameHindi})` : "")} />
        <TextField
          type="date"
          size="small"
          fullWidth
          label="Date of birth"
          value={(dob || "").slice(0, 10)}
          onChange={(e) => onField("dob", e.target.value)}
          InputLabelProps={{ shrink: true }}
          inputProps={{ max: new Date().toISOString().slice(0, 10) }}
          helperText={
            age !== null
              ? `${age} yrs${extras.dob && person.dob ? ` • tree has ${formatDate("en", person.dob)}` : ""}`
              : undefined
          }
          sx={{ "& .MuiOutlinedInput-root": { bgcolor: C.canvas, borderRadius: 2 } }}
        />
        {input("birthPlace", "Birth place", { placeholder: "e.g. Hisar, Haryana", fallback: person.birthPlaceName || undefined })}
        {input("birthTime", "Time of birth", { placeholder: "e.g. 10:30 AM" })}
        <Stack direction="row" spacing={1.5}>
          {input("height", "Height", { placeholder: "e.g. 5 ft 5 in" })}
          {input("maritalStatus", "Marital status", {
            select: CHOICES.maritalStatus,
            fallback: person.isMarried ? "Married" : "Never Married",
          })}
        </Stack>
        <Stack direction="row" spacing={1.5}>
          {input("manglik", "Manglik", { select: CHOICES.manglik })}
          {input("rashi", "Rashi")}
        </Stack>
        <Stack direction="row" spacing={1.5}>
          {input("complexion", "Complexion", { select: CHOICES.complexion })}
          {input("diet", "Diet", { select: CHOICES.diet })}
        </Stack>
      </Card>

      <Card id="family" title="Family Background" right={SYNCED}>
        <Synced label="Father" value={father ? personName("en", father) : ""} />
        <Synced label="Mother" value={mother ? personName("en", mother) : ""} />
        <Synced label="Siblings (living)" value={siblingText} />
        <Synced
          label="Ancestral seat"
          value={
            person.ancestralSeat
              ? [person.ancestralSeat.village, person.ancestralSeat.district, person.ancestralSeat.state]
                  .filter(Boolean)
                  .join(", ")
              : ""
          }
        />
        {input("religion", "Religion")}
        {input("caste", "Caste / Community", { fallback: person.casteName || undefined })}
        {input("gotra", "Gotra", { fallback: person.gotra || undefined })}
        {input("gotraMother", "Mother's gotra", { fallback: m?.mother?.gotra || undefined })}
        {input("gotraDadi", "Dadi's gotra (father's mother)", { fallback: m?.paternalGrandmother?.gotra || undefined })}
        {input("gotraNani", "Nani's gotra (mother's mother)", { fallback: m?.maternalGrandmother?.gotra || undefined })}
        <Box
          sx={{
            display: "flex",
            alignItems: "center",
            gap: 1,
            bgcolor: C.greenSoft,
            border: `1px solid #bfe8d2`,
            borderRadius: 3,
            px: 1.5,
            py: 0.75,
          }}
        >
          <VerifiedUserOutlinedIcon sx={{ color: C.green }} />
          <Typography variant="body2" sx={{ flex: 1, fontWeight: 600, color: C.ink }}>
            Include Kinvia verified lineage seal
          </Typography>
          <Switch checked={extras.showSeal} onChange={(e) => onToggle("showSeal", e.target.checked)} />
        </Box>
        <Typography variant="caption" sx={{ color: C.muted }}>
          Names and gotra follow the language you pick when previewing: Hindi where the tree has it, otherwise English.
        </Typography>
      </Card>

      <Card id="career" title="Education & Profession" right={career ? SYNCED : undefined}>
        {input("education", "Highest education", {
          fallback: career ? [career.highestDegree, career.university].filter(Boolean).join(", ") : undefined,
        })}
        {input("occupation", "Profession", {
          fallback: career ? [career.title, career.organization].filter(Boolean).join(", ") : undefined,
        })}
        {input("income", "Annual income (optional)", { placeholder: "e.g. 12 LPA" })}
      </Card>

      <Card id="about" title="About & Expectations">
        {input("aboutMe", "About me", { multiline: true })}
        {input("expectations", "Partner preferences", { multiline: true })}
      </Card>

      <Card
        id="contact"
        title="Contact & Privacy"
        right={<LockOutlinedIcon sx={{ color: C.muted }} />}
      >
        {input("contactName", "Primary contact person", { placeholder: "e.g. Father" })}
        {input("contactPhone", "Contact phone")}
        {input("contactAddress", "Address", { multiline: true })}
        <Typography variant="caption" sx={{ color: C.muted }}>
          Details you type here are saved only on this device.
        </Typography>
      </Card>
    </Stack>
  );
};
