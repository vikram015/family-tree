import React, { useEffect, useRef, useState } from "react";
import { Box, Typography } from "@mui/material";
import { PAPER_TEMPLATES, CARD_TEMPLATE_ID } from "./biodataTemplates";
import { BIODATA_COLORS as C } from "./biodataTheme";
import { PAPER_WIDTH } from "./BiodataPaper";

/** A row of swatches to pick the look of the biodata. */
export const BiodataTemplatePicker: React.FC<{ value: string; onChange: (id: string) => void }> = ({
  value,
  onChange,
}) => {
  const options = [
    { id: CARD_TEMPLATE_ID, name: "Card", accent: C.blue, bg: C.canvas },
    ...PAPER_TEMPLATES.map((t) => ({ id: t.id, name: t.name, accent: t.accent, bg: t.paperBg })),
  ];
  return (
    <Box sx={{ display: "flex", gap: 1.5, overflowX: "auto", pb: 1, mb: 1.5 }} role="radiogroup" aria-label="Template">
      {options.map((o) => {
        const on = o.id === value;
        return (
          <Box
            key={o.id}
            role="radio"
            aria-checked={on}
            tabIndex={0}
            onClick={() => onChange(o.id)}
            onKeyDown={(e) => (e.key === "Enter" || e.key === " ") && onChange(o.id)}
            sx={{ cursor: "pointer", textAlign: "center", flexShrink: 0 }}
          >
            <Box
              sx={{
                width: 56,
                height: 76,
                bgcolor: o.bg,
                borderRadius: 1.5,
                border: `2px solid ${on ? o.accent : C.border}`,
                boxShadow: on ? `0 0 0 2px ${o.accent}33` : "none",
                p: "8px 7px",
                display: "flex",
                flexDirection: "column",
                gap: "5px",
              }}
            >
              <Box sx={{ height: 6, bgcolor: o.accent, borderRadius: o.id === "garden" || o.id === CARD_TEMPLATE_ID ? 3 : 0 }} />
              {[0, 1, 2].map((i) => (
                <Box key={i} sx={{ height: 3, bgcolor: `${o.accent}44`, width: i === 2 ? "60%" : "100%" }} />
              ))}
              <Box sx={{ height: 6, bgcolor: o.accent, mt: 0.5, borderRadius: o.id === "garden" || o.id === CARD_TEMPLATE_ID ? 3 : 0 }} />
              <Box sx={{ height: 3, bgcolor: `${o.accent}44` }} />
            </Box>
            <Typography sx={{ fontSize: 12, mt: 0.5, fontWeight: on ? 700 : 500, color: on ? C.ink : C.muted }}>
              {o.name}
            </Typography>
          </Box>
        );
      })}
    </Box>
  );
};

/** Shows a fixed-width A4 child scaled down to fit the available width. */
export const ScaledSheet: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const outer = useRef<HTMLDivElement>(null);
  const inner = useRef<HTMLDivElement>(null);
  const [scale, setScale] = useState(0.5);
  const [innerH, setInnerH] = useState(1122);

  useEffect(() => {
    const measure = () => {
      if (outer.current) setScale(Math.min(1, outer.current.clientWidth / PAPER_WIDTH));
      if (inner.current) setInnerH(inner.current.offsetHeight);
    };
    measure();
    const ro = new ResizeObserver(measure);
    if (outer.current) ro.observe(outer.current);
    if (inner.current) ro.observe(inner.current);
    return () => ro.disconnect();
  }, []);

  return (
    <Box
      ref={outer}
      sx={{ width: "100%", height: innerH * scale, overflow: "hidden", boxShadow: C.shadow, border: `1px solid ${C.border}` }}
    >
      <Box ref={inner} sx={{ width: PAPER_WIDTH, transform: `scale(${scale})`, transformOrigin: "top left" }}>
        {children}
      </Box>
    </Box>
  );
};
