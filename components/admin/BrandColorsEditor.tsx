"use client";

import { useState, type CSSProperties } from "react";

type BrandColors = { primaryColor: string; secondaryColor: string };

export function BrandColorsEditor({ primaryColor, secondaryColor }: BrandColors) {
  const [primary, setPrimary] = useState(primaryColor);
  const [secondary, setSecondary] = useState(secondaryColor);
  const previewStyle = {
    "--preview-primary": primary,
    "--preview-secondary": secondary,
  } as CSSProperties;

  return <>
    <div className="workspace-form-grid brand-color-inputs">
      <label>اللون الأساسي <span className="brand-color-value">{primary.toUpperCase()}</span><input name="primary_color" type="color" value={primary} onChange={(event) => setPrimary(event.target.value)} /></label>
      <label>اللون الثانوي <span className="brand-color-value">{secondary.toUpperCase()}</span><input name="secondary_color" type="color" value={secondary} onChange={(event) => setSecondary(event.target.value)} /></label>
    </div>
    <div className="brand-live-preview" style={previewStyle} aria-live="polite">
      <span className="brand-live-preview-label">معاينة ألوان الموقع</span>
      <div className="brand-live-preview-card"><span className="brand-preview-mark">س</span><div><strong>سفاري</strong><small>رحلتك تبدأ بثقة</small></div><button type="button">استكشف الرحلات</button></div>
    </div>
  </>;
}
