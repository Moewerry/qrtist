// Keep gallery artwork and the applied design in sync, including decorations.
export function templateStyle(template) {
  return {
    fg: template.fg,
    bg: template.bg,
    pattern: template.dots,
    outerCorner: template.outer,
    innerCorner: template.inner,
    useGradient: !!template.grad2,
    gradientColor2: template.grad2 || "#3b82f6",
    frame: template.frame || "none",
    frameColor: template.frameColor || template.fg,
    logoPreset: template.logo || "none",
    logoColor: template.fg,
    logoSize: 18,
    logoMargin: 4,
  };
}
