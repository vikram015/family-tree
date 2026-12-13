import React, { useCallback, useEffect, useState } from "react";
import Cropper, { Area } from "react-easy-crop";
import {
  Box,
  Button,
  CircularProgress,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  Slider,
  Typography,
} from "@mui/material";

/**
 * Frame a photo for the biodata's portrait slot.
 *
 * The app's shared ImageCropper is square and tied to uploading a profile photo.
 * A biodata photo is a portrait rectangle kept only on this device, so it gets
 * its own small dialog over the same cropping library.
 */

/** Width / height of the photo slot on the biodata (150 x 190 px). */
export const PHOTO_ASPECT = 150 / 190;

const OUTPUT_WIDTH = 450;

function loadImage(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error("Could not load the photo to adjust it"));
    // Needed for a remote profile photo; harmless for a data: URL.
    img.crossOrigin = "anonymous";
    img.src = src;
  });
}

async function cropToDataUrl(src: string, area: Area): Promise<string> {
  const img = await loadImage(src);
  const canvas = document.createElement("canvas");
  canvas.width = OUTPUT_WIDTH;
  canvas.height = Math.round(OUTPUT_WIDTH / PHOTO_ASPECT);
  const ctx = canvas.getContext("2d")!;
  ctx.drawImage(img, area.x, area.y, area.width, area.height, 0, 0, canvas.width, canvas.height);
  // toDataURL throws if a remote image tainted the canvas (no CORS headers).
  return canvas.toDataURL("image/jpeg", 0.9);
}

type Props = {
  open: boolean;
  /** The image to frame: a data URL, or the profile photo's URL. */
  src: string | null;
  onCancel: () => void;
  onDone: (croppedDataUrl: string) => void;
};

export const PhotoCropDialog: React.FC<Props> = ({ open, src, onCancel, onDone }) => {
  const [crop, setCrop] = useState({ x: 0, y: 0 });
  const [zoom, setZoom] = useState(1);
  const [area, setArea] = useState<Area | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (open) {
      setCrop({ x: 0, y: 0 });
      setZoom(1);
      setArea(null);
      setError(null);
    }
  }, [open, src]);

  const onComplete = useCallback((_: Area, pixels: Area) => setArea(pixels), []);

  const confirm = async () => {
    if (!src || !area) return;
    setBusy(true);
    setError(null);
    try {
      onDone(await cropToDataUrl(src, area));
    } catch (e: any) {
      setError(
        /tainted|insecure|security/i.test(e?.message || "")
          ? "This photo can't be adjusted here. Choose the file again with Change photo."
          : e?.message || "Could not crop the photo",
      );
    } finally {
      setBusy(false);
    }
  };

  return (
    <Dialog open={open} onClose={busy ? undefined : onCancel} fullWidth maxWidth="xs">
      <DialogTitle>Adjust photo</DialogTitle>
      <DialogContent>
        <Box sx={{ position: "relative", width: "100%", height: 360, bgcolor: "#0f172a" }}>
          {src && (
            <Cropper
              image={src}
              crop={crop}
              zoom={zoom}
              aspect={PHOTO_ASPECT}
              onCropChange={setCrop}
              onZoomChange={setZoom}
              onCropComplete={onComplete}
              showGrid={false}
              // Lets a remote profile photo be drawn to the canvas afterwards.
              {...({ crossOrigin: "anonymous" } as any)}
            />
          )}
        </Box>
        <Typography variant="caption" color="text.secondary" sx={{ display: "block", mt: 1.5 }}>
          Drag to move, use the slider to zoom.
        </Typography>
        <Slider
          size="small"
          min={1}
          max={3}
          step={0.01}
          value={zoom}
          onChange={(_, v) => setZoom(v as number)}
          aria-label="Zoom"
        />
        {error && (
          <Typography variant="body2" color="error" sx={{ mt: 1 }}>
            {error}
          </Typography>
        )}
      </DialogContent>
      <DialogActions>
        <Button onClick={onCancel} disabled={busy}>
          Cancel
        </Button>
        <Button
          variant="contained"
          onClick={confirm}
          disabled={busy || !area}
          startIcon={busy ? <CircularProgress size={16} color="inherit" /> : undefined}
        >
          Use photo
        </Button>
      </DialogActions>
    </Dialog>
  );
};
